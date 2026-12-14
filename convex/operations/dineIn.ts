import { ConvexError, v } from "convex/values";
import { query, mutation, type MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { basketOrder } from "./basketContracts";
import { serviceLimits, emptyServiceLimits } from "./dineInContracts";
import {
  dineInActor,
  dineInDigest,
  dineInFact,
  dineInResponsible,
  requireDineInKey,
  type DineInCtx,
} from "./dineInAccess";
import { validServiceLimits, serviceDueAt } from "./dineInTiming";
import { readServiceItems, readServiceSummary } from "./dineInModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { canReadOperationalOrder } from "./orderCardHelpers";
import { estimateForOrder } from "./deliveryEstimates";
import { bagInputValidator } from "../catalog/bagContracts";
import { resolveBag } from "../catalog/bagResolver";
import {
  configuredItemFields,
  configuredOrderTotal,
} from "../venda/configuredItems";
import { enqueuePresencialItems } from "../venda/presencialPreparation";
import { ensureRegistry } from "../clients/registry";
import { event } from "../venda/presencialUtils";
import { dispatchKey } from "./dispatchContracts";
import { dineInWhatsAppAvailable, prepareDineInNotice } from "./orderNotifications";
import { whatsappPhone } from "./orderNotificationsModel";
const scope = { credential: v.string(), unit: v.string() };
export const clock = query({ args: {}, handler: () => Date.now() });
async function newLocationToken(ctx: DineInCtx, token?: string) {
  requireDineInKey(token ?? "");
  if (
    await ctx.db
      .query("dineInLocations")
      .withIndex("by_token", (q) => q.eq("token", token!))
      .unique()
  )
    throw new ConvexError("dine_in_conflict");
  return token!;
}
const consumptionName = (c: Doc<"dineInConsumptions">) =>
  c.alias?.trim() || `Consumo ${String(c.number).padStart(2, "0")}`;
async function location(ctx: DineInCtx, token: string) {
  requireDineInKey(token);
  const row = await ctx.db
    .query("dineInLocations")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
  if (!row?.enabled || row.unit !== "matriz")
    throw new ConvexError("dine_in_unavailable");
  if (!row.key.startsWith("order:") && row.key !== "balcao") {
    const settings = await ctx.db
      .query("presencialTableSettings")
      .withIndex("by_unit", (q) => q.eq("unit", row.unit))
      .unique();
    if (!settings?.activeKeys.includes(row.key))
      throw new ConvexError("dine_in_unavailable");
  }
  return row;
}
async function liveVisit(ctx: DineInCtx, visit: Doc<"dineInVisits">) {
  if (visit.state !== "active") return false;
  if (!visit.pedidoId) return true;
  const p = await ctx.db.get(visit.pedidoId);
  if (
    !p ||
    p.unit !== visit.unit ||
    p.statusEntidade !== "ativo" ||
    p.adjustmentCancelled ||
    ["pago", "cancelado"].includes(p.status)
  )
    return false;
  if (p.presencialComandaId) {
    const c = await ctx.db.get(p.presencialComandaId);
    if (!c || c.state !== "aberta" || c.released) return false;
  }
  const f = await ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_order", (q) =>
      q
        .eq("unit", visit.unit)
        .eq("orderKey", dispatchKey({ kind: "presencial", pedidoId: p._id })),
    )
    .unique();
  return !f?.finalized;
}
async function owned(
  ctx: DineInCtx,
  where: Doc<"dineInLocations">,
  credential: string,
) {
  requireDineInKey(credential);
  const hash = await dineInDigest(credential);
  const consumption = await ctx.db
    .query("dineInConsumptions")
    .withIndex("by_location_credential", (q) =>
      q.eq("locationId", where._id).eq("credentialHash", hash),
    )
    .order("desc")
    .first();
  const visit = consumption ? await ctx.db.get(consumption.visitId) : null;
  return { hash, consumption, visit };
}
async function ownResult(
  ctx: DineInCtx,
  c: Doc<"dineInConsumptions">,
  visit: Doc<"dineInVisits">,
) {
  const requests = await ctx.db
    .query("dineInRequests")
    .withIndex("by_visit", (q) => q.eq("visitId", visit._id))
    .order("desc")
    .collect();
  const own = requests.filter(
    (r) => r.consumptionId === c._id && r.unit === c.unit,
  );
  const service = visit.pedidoId
    ? await readServiceItems(ctx, c.unit, {
        kind: "presencial",
        pedidoId: visit.pedidoId,
      })
    : null;
  const keys = new Set<string>(own.flatMap((r) => r.itemIds ?? []));
  const items = service?.items.filter((i) => keys.has(i.key)) ?? [];
  const timers = items.map((i) => ({
    key: i.key,
    stage: i.stage,
    startedAt: i.startedAt,
    dueAt: i.dueAt,
    quantity: i.quantity - i.servedQuantity,
  }));
  const settings = await ctx.db
    .query("dineInSettings")
    .withIndex("by_unit", (q) => q.eq("unit", c.unit))
    .unique();
  for (const r of own.filter((r) => r.state === "pending"))
    timers.push({
      key: r._id,
      stage: "requested",
      startedAt: r.createdAt,
      dueAt: serviceDueAt(
        "requested",
        r.createdAt,
        settings?.limits ?? emptyServiceLimits,
      ),
      quantity: r.items.reduce((s, i) => s + i.quantity, 0),
    });
  return {
    name: consumptionName(c),
    consumptionId: c._id,
    closed: !(await liveVisit(ctx, visit)),
    orderNumber: service?.number ?? null,
    items,
    requests: own.map((r) => ({
      id: r._id,
      state: r.state,
      createdAt: r.createdAt,
      reason: r.reason ?? null,
      items: r.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        totalCents: i.totalCents,
      })),
      totalCents: r.items.reduce((s, i) => s + i.totalCents, 0),
    })),
    summary: {
      pending: items.reduce((s, i) => s + i.quantity - i.servedQuantity, 0),
      ready: items
        .filter((i) => i.stage === "ready")
        .reduce((s, i) => s + i.quantity - i.servedQuantity, 0),
      served: items.reduce((s, i) => s + i.servedQuantity, 0),
      newRequests: own.filter((r) => r.state === "pending").length,
      warningMinutes: settings?.limits.warningMinutes ?? null,
      timers,
      serverNow: Date.now(),
    },
  };
}
export const administration = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await dineInActor(ctx, args);
    const settings = await ctx.db
      .query("dineInSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    const tables = await ctx.db
      .query("presencialTableSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    const locations = await ctx.db
      .query("dineInLocations")
      .withIndex("by_unit_key", (q) => q.eq("unit", args.unit))
      .collect();
    const people = (await ctx.db.query("operators").collect())
      .filter(
        (o) =>
          o.active &&
          (o.units.includes(args.unit) || o.units.includes("*")) &&
          hasOperationalRole(o, ["gerente", "atendente", "caixa"], args.unit),
      )
      .map((o) => ({ id: o._id, name: o.name, code: o.operatorId }));
    const categories = (await ctx.db.query("categories").collect())
      .filter((c) => c.active)
      .map((c) => ({ id: c._id, name: c.name }));
    return {
      canConfigure: isManagerRole(actor.role),
      version: settings?.version ?? 0,
      limits: settings?.limits ?? emptyServiceLimits,
      categories: settings?.categories ?? [],
      availableCategories: categories,
      tableKeys: tables?.activeKeys ?? [],
      people,
      locations: locations
        .filter((l) => !l.key.startsWith("order:"))
        .map((l) => ({
          id: l._id,
          key: l.key,
          label: l.label,
          token: l.token,
          enabled: l.enabled,
          responsibleId: l.responsibleId,
          version: l.version,
        })),
    };
  },
});
export const saveSettings = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    limits: serviceLimits,
    categories: v.array(
      v.object({
        categoryId: v.id("categories"),
        preparationMinutes: v.union(v.number(), v.null()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const actor = await dineInActor(ctx, args, true);
    const old = await ctx.db
      .query("dineInSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if ((old?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("dine_in_conflict");
    if (
      !validServiceLimits(args.limits) ||
      new Set(args.categories.map((c) => c.categoryId)).size !==
        args.categories.length ||
      args.categories.length > 100
    )
      throw new ConvexError("dine_in_invalid");
    for (const c of args.categories) {
      const row = await ctx.db.get(c.categoryId);
      if (
        !row?.active ||
        (c.preparationMinutes !== null &&
          (!Number.isSafeInteger(c.preparationMinutes) ||
            c.preparationMinutes <= 0 ||
            c.preparationMinutes > 1440))
      )
        throw new ConvexError("dine_in_invalid");
    }
    const value = {
      unit: args.unit,
      version: (old?.version ?? 0) + 1,
      limits: args.limits,
      categories: args.categories,
      fact: dineInFact(actor),
    };
    if (old) await ctx.db.patch(old._id, value);
    else await ctx.db.insert("dineInSettings", value);
    return { version: value.version };
  },
});
export const saveLocation = mutation({
  args: {
    ...scope,
    token: v.optional(v.string()),
    key: v.string(),
    responsibleId: v.id("operators"),
    enabled: v.boolean(),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await dineInActor(ctx, args, true);
    const tables = await ctx.db
      .query("presencialTableSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if (args.key !== "balcao" && !tables?.activeKeys.includes(args.key))
      throw new ConvexError("mesas_inactive");
    const responsible = await ctx.db.get(args.responsibleId);
    if (
      !responsible?.active ||
      (!responsible.units.includes(args.unit) &&
        !responsible.units.includes("*")) ||
      !hasOperationalRole(
        responsible,
        ["gerente", "atendente", "caixa"],
        args.unit,
      )
    )
      throw new ConvexError("client_forbidden");
    const old = await ctx.db
      .query("dineInLocations")
      .withIndex("by_unit_key", (q) =>
        q.eq("unit", args.unit).eq("key", args.key),
      )
      .unique();
    if ((old?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("dine_in_conflict");
    const label =
      args.key === "balcao"
        ? "Balcão"
        : `Mesa ${Number(args.key.split(":")[1])} · ${args.key.startsWith("salao:") ? "Salão" : "Calçada"}`;
    const value = {
      unit: args.unit,
      key: args.key,
      label,
      token: old?.token ?? (await newLocationToken(ctx, args.token)),
      responsibleId: args.responsibleId,
      enabled: args.enabled,
      version: (old?.version ?? 0) + 1,
      fact: dineInFact(actor),
    };
    if (old) await ctx.db.patch(old._id, value);
    else await ctx.db.insert("dineInLocations", value);
    return { token: value.token, label };
  },
});
export const visitForOrder = mutation({
  args: { ...scope, pedidoId: v.id("pedidos"), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const actor = await dineInActor(ctx, args);
    const order = await ctx.db.get(args.pedidoId);
    if (
      !order ||
      order.unit !== args.unit ||
      !["mesa", "consumo_local", "retirada"].includes(
        order.modalidadeAtendimento,
      ) ||
      ["pago", "cancelado"].includes(order.status) ||
      order.statusEntidade !== "ativo"
    )
      throw new ConvexError("dine_in_closed");
    const key = `order:${order._id}`;
    let l = await ctx.db
      .query("dineInLocations")
      .withIndex("by_unit_key", (q) => q.eq("unit", args.unit).eq("key", key))
      .unique();
    if (!l) {
      const opener = await ctx.db.get(order.operadorAberturaId);
      const responsible = opener?.active ? opener : actor;
      const id = await ctx.db.insert("dineInLocations", {
        unit: args.unit,
        key,
        label:
          order.modalidadeAtendimento === "mesa"
            ? `Mesa ${order.mesaNumeroSnapshot} · Pedido #${order.numero}`
            : `Balcão · Pedido #${order.numero}`,
        token: await newLocationToken(ctx, args.token),
        enabled: true,
        responsibleId: responsible._id,
        version: 1,
        fact: dineInFact(actor),
      });
      l = (await ctx.db.get(id))!;
    }
    let visit = (
      await ctx.db
        .query("dineInVisits")
        .withIndex("by_order", (q) => q.eq("pedidoId", order._id))
        .collect()
    ).find((v) => v.locationId === l!._id && v.state === "active");
    if (!visit) {
      const id = await ctx.db.insert("dineInVisits", {
        unit: args.unit,
        locationId: l._id,
        pedidoId: order._id,
        responsibleId: l.responsibleId,
        state: "active",
        nextConsumption: 1,
        createdAt: Date.now(),
        version: 1,
      });
      visit = (await ctx.db.get(id))!;
    }
    if (!(await liveVisit(ctx, visit))) throw new ConvexError("dine_in_closed");
    return { token: l.token, label: l.label };
  },
});
export const publicLocation = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const l = await location(ctx, args.token);
    const automatic = await isTableQr(ctx, l);
    return { label: l.label, automatic, whatsappAvailable: automatic && await dineInWhatsAppAvailable(ctx, l.unit) };
  },
});
export const guestRead = query({
  args: { token: v.string(), credential: v.string() },
  handler: async (ctx, args) => {
    const l = await location(ctx, args.token),
      o = await owned(ctx, l, args.credential),
      automatic = await isTableQr(ctx, l);
    return o.consumption && o.visit
      ? { label: l.label, automatic, ...(await ownResult(ctx, o.consumption, o.visit)) }
      : {
          label: l.label,
          automatic,
          name: null,
          consumptionId: null,
          closed: false,
          orderNumber: null,
          items: [],
          requests: [],
          summary: null,
        };
  },
});
export const guestPreview = query({
  args: {
    token: v.string(),
    credential: v.string(),
    items: v.array(bagInputValidator),
  },
  handler: async (ctx, args) => {
    await location(ctx, args.token);
    requireDineInKey(args.credential);
    return resolveBag(ctx, args.items, 1);
  },
});
export const guestSubmit = mutation({
  args: {
    token: v.string(),
    credential: v.string(),
    operationId: v.string(),
    expectedConditionsHash: v.string(),
    items: v.array(bagInputValidator),
    alias: v.optional(v.string()),
    whatsappOptInPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const l = await location(ctx, args.token);
    const automatic = await isTableQr(ctx, l);
    const phone = args.whatsappOptInPhone && whatsappPhone(args.whatsappOptInPhone);
    if (args.whatsappOptInPhone !== undefined && (!automatic || !phone))
      throw new ConvexError("dine_in_whatsapp_phone_invalid");
    requireDineInKey(args.operationId);
    const own = await owned(ctx, l, args.credential);
    const fingerprint = await dineInDigest(
      JSON.stringify([
        args.expectedConditionsHash,
        args.items,
        args.alias ?? null,
        ...(phone ? [phone] : []),
      ]),
    );
    const previousMembers = await ctx.db
      .query("dineInConsumptions")
      .withIndex("by_location_credential", (q) =>
        q.eq("locationId", l._id).eq("credentialHash", own.hash),
      )
      .collect();
    for (const member of previousMembers) {
      const prior = await ctx.db
        .query("dineInRequests")
        .withIndex("by_consumption_operation", (q) =>
          q.eq("consumptionId", member._id).eq("operationId", args.operationId),
        )
        .unique();
      if (prior) {
        if (prior.fingerprint !== fingerprint)
          throw new ConvexError("dine_in_conflict");
        return { requestId: prior._id, name: consumptionName(member), preparing: prior.guestAcceptedAt !== undefined };
      }
    }
    let visit =
      own.visit && (await liveVisit(ctx, own.visit)) ? own.visit : null;
    if (!visit) {
      const visits = await ctx.db
        .query("dineInVisits")
        .withIndex("by_location_state", (q) =>
          q.eq("locationId", l._id).eq("state", "active"),
        )
        .collect();
      for (const candidate of visits) {
        if (!(await liveVisit(ctx, candidate)))
          await ctx.db.patch(candidate._id, {
            state: "closed",
            closedAt: Date.now(),
          });
        else if (l.key !== "balcao") {
          visit = candidate;
          break;
        }
      }
    }
    if (!visit && l.key.startsWith("order:"))
      throw new ConvexError("dine_in_closed");
    const quote = await resolveBag(ctx, args.items, 1);
    if (
      quote.issues.length ||
      quote.conditionsHash !== args.expectedConditionsHash
    )
      throw new ConvexError("bag_review_required");
    if (args.alias && args.alias.trim().length > 60)
      throw new ConvexError("dine_in_invalid");
    if (!visit) {
      const id = await ctx.db.insert("dineInVisits", {
        unit: l.unit,
        locationId: l._id,
        responsibleId: l.responsibleId,
        state: "active",
        nextConsumption: 1,
        createdAt: Date.now(),
        version: 1,
      });
      visit = (await ctx.db.get(id))!;
    }
    let c = own.consumption?.visitId === visit._id ? own.consumption : null;
    if (!c) {
      let number =
        l.key === "balcao" ? (l.nextConsumption ?? 1) : visit.nextConsumption;
      if (visit.pedidoId) {
        const related = await ctx.db
          .query("dineInVisits")
          .withIndex("by_order", (q) => q.eq("pedidoId", visit!.pedidoId))
          .collect();
        for (const v of related) {
          const members = await ctx.db
            .query("dineInConsumptions")
            .withIndex("by_visit", (q) => q.eq("visitId", v._id))
            .collect();
          number = Math.max(number, ...members.map((m) => m.number + 1));
        }
      }
      const id = await ctx.db.insert("dineInConsumptions", {
        unit: l.unit,
        locationId: l._id,
        visitId: visit._id,
        credentialHash: own.hash,
        number,
        createdAt: Date.now(),
        ...(args.alias?.trim() ? { alias: args.alias.trim() } : {}),
      });
      c = (await ctx.db.get(id))!;
      await ctx.db.patch(visit._id, {
        nextConsumption: number + 1,
        version: visit.version + 1,
      });
      if (l.key === "balcao")
        await ctx.db.patch(l._id, { nextConsumption: number + 1 });
    }
    const pending = await ctx.db
      .query("dineInRequests")
      .withIndex("by_visit", (q) => q.eq("visitId", visit._id))
      .collect();
    if (
      pending.filter((r) => r.consumptionId === c!._id && r.state === "pending")
        .length >= 20
    )
      throw new ConvexError("dine_in_pending_limit");
    const id = await ctx.db.insert("dineInRequests", {
      unit: l.unit,
      visitId: visit._id,
      consumptionId: c._id,
      operationId: args.operationId,
      fingerprint,
      conditionsHash: quote.conditionsHash,
      inputs: args.items.map((input) => ({
        ...input,
        expectedUnitCents: quote.items.find((i) => i.itemKey === input.itemKey)!
          .unitCents,
      })),
      items: quote.items,
      state: "pending",
      createdAt: Date.now(),
    });
    await ctx.db.insert("dineInEvents", {
      unit: l.unit,
      visitId: visit._id,
      ...(visit.pedidoId
        ? {
            orderKey: dispatchKey({
              kind: "presencial",
              pedidoId: visit.pedidoId,
            }),
          }
        : {}),
      at: Date.now(),
      action: "qr_requested",
      summary: `${consumptionName(c)} solicitou ${quote.items.map((i) => `${i.quantity} ${i.name}`).join(" · ")}`,
    });
    if (automatic) {
      const responsible = await ctx.db.get(visit.responsibleId);
      if (!responsible?.active || !hasOperationalRole(responsible, ["gerente", "atendente", "caixa"], l.unit))
        throw new ConvexError("dine_in_unavailable");
      const request = (await ctx.db.get(id))!;
      const { pedidoId, name, at } = await acceptGuestRequest(ctx, request, visit, l, responsible, quote, true);
      if (phone) await prepareDineInNotice(ctx, request, pedidoId, phone, name, at);
      return { requestId: id, name, preparing: true };
    }
    return { requestId: id, name: consumptionName(c), preparing: false };
  },
});
async function isTableQr(ctx: DineInCtx, location: Doc<"dineInLocations">) {
  const { key } = location;
  if (key.startsWith("salao:") || key.startsWith("calcada:")) return true;
  if (!key.startsWith("order:")) return false;
  const orderId = ctx.db.normalizeId("pedidos", key.slice("order:".length));
  const order = orderId && await ctx.db.get(orderId);
  return Boolean(order && order.unit === location.unit && order.modalidadeAtendimento === "mesa");
}
export const alias = mutation({
  args: { token: v.string(), credential: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const l = await location(ctx, args.token),
      o = await owned(ctx, l, args.credential);
    if (
      !o.consumption ||
      !o.visit ||
      !(await liveVisit(ctx, o.visit)) ||
      args.name.trim().length > 60
    )
      throw new ConvexError("dine_in_unavailable");
    await ctx.db.patch(o.consumption._id, {
      alias: args.name.trim() || undefined,
    });
    return null;
  },
});

async function createOrder(
  ctx: MutationCtx,
  visit: Doc<"dineInVisits">,
  l: Doc<"dineInLocations">,
  actor: Doc<"operators">,
) {
  if (visit.pedidoId) {
    const p = await ctx.db.get(visit.pedidoId);
    if (!p || !(await liveVisit(ctx, visit)))
      throw new ConvexError("dine_in_closed");
    return p;
  }
  if (l.key.startsWith("order:")) throw new ConvexError("dine_in_closed");
  const table = l.key !== "balcao";
  if (table) {
    const config = await ctx.db
      .query("presencialTableSettings")
      .withIndex("by_unit", (q) => q.eq("unit", l.unit))
      .unique();
    if (!config?.activeKeys.includes(l.key))
      throw new ConvexError("mesas_inactive");
    const accounts = await ctx.db
      .query("presencialComandas")
      .withIndex("by_unit", (q) => q.eq("unit", l.unit))
      .collect();
    const current = accounts.filter(
      (c) => c.tableKey === l.key && c.state === "aberta" && !c.released,
    );
    if (current.length > 1) throw new ConvexError("dine_in_conflict");
    if (current[0]) {
      const p = await ctx.db.get(current[0].pedidoId);
      if (
        !p ||
        p.unit !== l.unit ||
        p.statusEntidade !== "ativo" ||
        ["pago", "cancelado"].includes(p.status)
      )
        throw new ConvexError("dine_in_closed");
      await ctx.db.patch(visit._id, { pedidoId: p._id });
      return p;
    }
  }
  const registry = await ensureRegistry(ctx),
    general = (await ctx.db.get(registry.generalId))!;
  const last = await ctx.db
    .query("pedidos")
    .withIndex("by_unit_numero", (q) => q.eq("unit", l.unit))
    .order("desc")
    .first();
  const n = last ? Number(last.numero) + 1 : 1;
  if (!Number.isSafeInteger(n) || n < 1)
    throw new ConvexError("dine_in_invalid");
  const id = await ctx.db.insert("pedidos", {
    unit: l.unit,
    numero: String(n).padStart(6, "0"),
    canalOrigem: table ? "garcom" : "balcao",
    modalidadeAtendimento: table ? "mesa" : "consumo_local",
    status: "aberto",
    statusEntidade: "ativo",
    operadorAberturaId: actor._id,
    operadorAberturaNomeSnapshot: actor.name,
    clientRegistrationId: general._id,
    clienteNomeSnapshot: general.name,
    totalBruto: 0,
    totalLiquido: 0,
    dataAbertura: new Date().toISOString(),
    ...(table
      ? {
          mesaId: `${l.unit}:${l.key}`,
          mesaAreaSnapshot: l.key.split(":")[0] as "salao" | "calcada",
          mesaNumeroSnapshot: Number(l.key.split(":")[1]),
        }
      : {}),
  });
  if (table) {
    const c = await ctx.db.insert("presencialComandas", {
      unit: l.unit,
      tableKey: l.key,
      pedidoId: id,
      state: "aberta",
      currentRound: 1,
      version: 1,
    });
    await ctx.db.patch(id, { presencialComandaId: c });
  }
  await ctx.db.patch(visit._id, { pedidoId: id });
  const p = (await ctx.db.get(id))!;
  await event(ctx, p, actor, "pedido_criado", {
    source: "QR",
    visitId: visit._id,
  });
  return p;
}
export const inbox = query({
  args: { credential: v.string() },
  handler: async (ctx, args) => {
    const s = await resolveOperatorSession(ctx, args.credential);
    if (!s) return [];
    const units = s.units.includes("*")
      ? ["matriz"]
      : s.units.filter((u) => u === "matriz");
    if (
      !units.length ||
      !hasOperationalRole(
        s.operator,
        ["gerente", "atendente", "caixa"],
        "matriz",
      )
    )
      return [];
    const pending = await ctx.db
      .query("dineInRequests")
      .withIndex("by_unit_state", (q) =>
        q.eq("unit", "matriz").eq("state", "pending"),
      )
      .order("asc")
      .take(200);
    const result = [];
    for (const r of pending) {
      const visit = await ctx.db.get(r.visitId);
      if (!visit || !(await dineInResponsible(ctx, visit, s.operator)))
        continue;
      const l = await ctx.db.get(visit.locationId),
        c = await ctx.db.get(r.consumptionId);
      if (!l || !c || l.unit !== r.unit || c.unit !== r.unit) continue;
      result.push({
        id: r._id,
        unit: r.unit,
        label: l.label,
        consumption: consumptionName(c),
        createdAt: r.createdAt,
        items: r.items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          note: i.note,
          totalCents: i.totalCents,
        })),
        totalCents: r.items.reduce((s, i) => s + i.totalCents, 0),
        order: visit.pedidoId
          ? { kind: "presencial" as const, pedidoId: visit.pedidoId }
          : null,
      });
    }
    return result;
  },
});
async function acceptGuestRequest(
  ctx: MutationCtx,
  r: Doc<"dineInRequests">,
  visit: Doc<"dineInVisits">,
  l: Doc<"dineInLocations">,
  actor: Doc<"operators">,
  quote: Awaited<ReturnType<typeof resolveBag>>,
  automatic: boolean,
) {
  const fact = dineInFact(actor);
  const order = await createOrder(ctx, visit, l, actor);
  let roundId: Id<"presencialRounds"> | undefined;
  if (order.presencialComandaId) {
    const c = await ctx.db.get(order.presencialComandaId);
    if (!c || c.unit !== r.unit || c.state !== "aberta" || c.released)
      throw new ConvexError("dine_in_closed");
    const rounds = await ctx.db
      .query("presencialRounds")
      .withIndex("by_comanda", (q) => q.eq("comandaId", c._id))
      .collect();
    const number = Math.max(
      c.currentRound,
      Math.max(...rounds.map((x) => x.number), 0) + 1,
    );
    roundId = await ctx.db.insert("presencialRounds", {
      unit: r.unit,
      comandaId: c._id,
      number,
      registeredAt: fact.at,
      registeredBy: actor._id,
    });
    await ctx.db.patch(c._id, {
      currentRound: number + 1,
      version: c.version + 1,
    });
  }
  const ids = [];
  for (const item of quote.items)
    ids.push(
      await ctx.db.insert("itensPedido", {
        ...configuredItemFields(order, item),
        presencialRoundId: roundId,
      }),
    );
  await configuredOrderTotal(ctx, order);
  await enqueuePresencialItems(
    ctx,
    (await ctx.db.get(order._id))!,
    actor,
    ids,
  );
  await ctx.db.patch(r._id, {
    state: "accepted",
    ...(automatic ? { guestAcceptedAt: fact.at } : { decision: fact }),
    itemIds: ids,
  });
  await ctx.db.patch(visit._id, {
    pedidoId: order._id,
    version: visit.version + 1,
  });
  const c = (await ctx.db.get(r.consumptionId))!;
  const otherVisits = await ctx.db
    .query("dineInVisits")
    .withIndex("by_order", (q) => q.eq("pedidoId", order._id))
    .collect();
  const otherMembers = (
    await Promise.all(
      otherVisits.map((v) =>
        ctx.db
          .query("dineInConsumptions")
          .withIndex("by_visit", (q) => q.eq("visitId", v._id))
          .collect(),
      ),
    )
  )
    .flat()
    .filter((m) => m._id !== c._id);
  if (otherMembers.some((m) => m.number === c.number)) {
    const number =
      Math.max(c.number, ...otherMembers.map((m) => m.number)) + 1;
    await ctx.db.patch(c._id, { number });
    c.number = number;
    await ctx.db.patch(visit._id, {
      nextConsumption: Math.max(visit.nextConsumption, number + 1),
    });
  }
  const earlier = await ctx.db
    .query("dineInEvents")
    .withIndex("by_visit", (q) => q.eq("visitId", visit._id))
    .collect();
  for (const e of earlier)
    if (!e.orderKey)
      await ctx.db.patch(e._id, {
        orderKey: dispatchKey({ kind: "presencial", pedidoId: order._id }),
      });
  await event(ctx, order, actor, "item_adicionado", {
    itemIds: ids,
    source: "QR",
    ...(automatic ? { automatic: true } : {}),
    consumption: consumptionName(c),
    requestId: r._id,
  });
  await ctx.db.insert("dineInEvents", {
    unit: r.unit,
    visitId: visit._id,
    orderKey: dispatchKey({ kind: "presencial", pedidoId: order._id }),
    at: fact.at,
    action: "qr_accepted",
    summary: `${consumptionName(c)} · Solicitação confirmada e encaminhada ao preparo.`,
    ...(!automatic ? { fact } : {}),
  });
  return { pedidoId: order._id, name: consumptionName(c), at: fact.at };
}
export const decide = mutation({
  args: { ...scope, requestId: v.id("dineInRequests"), accept: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await dineInActor(ctx, args),
      r = await ctx.db.get(args.requestId);
    if (!r || r.unit !== args.unit)
      throw new ConvexError("dine_in_unavailable");
    const visit = await ctx.db.get(r.visitId);
    if (!visit || !(await dineInResponsible(ctx, visit, actor)))
      throw new ConvexError("client_forbidden");
    if (r.state !== "pending") {
      if ((r.state === "accepted") !== args.accept)
        throw new ConvexError("dine_in_conflict");
      return { pedidoId: visit.pedidoId ?? null };
    }
    const fact = dineInFact(actor);
    if (!args.accept) {
      await ctx.db.patch(r._id, {
        state: "rejected",
        decision: fact,
        reason: "Solicitação não confirmada pelo estabelecimento.",
      });
      await ctx.db.insert("dineInEvents", {
        unit: r.unit,
        visitId: visit._id,
        ...(visit.pedidoId
          ? {
              orderKey: dispatchKey({
                kind: "presencial",
                pedidoId: visit.pedidoId,
              }),
            }
          : {}),
        at: fact.at,
        action: "qr_rejected",
        summary: "Solicitação pelo QR não confirmada.",
        fact,
      });
      return { pedidoId: visit.pedidoId ?? null };
    }
    const l = await ctx.db.get(visit.locationId);
    if (!l?.enabled) throw new ConvexError("dine_in_unavailable");
    const quote = await resolveBag(ctx, r.inputs, 1);
    if (quote.issues.length || quote.conditionsHash !== r.conditionsHash)
      throw new ConvexError("bag_review_required");
    const { pedidoId } = await acceptGuestRequest(ctx, r, visit, l, actor, quote, false);
    return { pedidoId };
  },
});
export const summary = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    if (!(await canReadOperationalOrder(ctx, args))) return null;
    return (await readServiceSummary(ctx, args.unit, args.order)) ?? null;
  },
});
export const detail = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    if (!(await canReadOperationalOrder(ctx, args)))
      throw new ConvexError("client_forbidden");
    const data = await readServiceItems(ctx, args.unit, args.order);
    return {
      ...data,
      estimate: data.delivery && !data.cancelled ? await estimateForOrder(ctx, args.unit, args.order) : null,
    };
  },
});
export const history = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    if (!(await canReadOperationalOrder(ctx, args)))
      throw new ConvexError("client_forbidden");
    return ctx.db
      .query("dineInEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)),
      )
      .order("desc")
      .take(200);
  },
});
