import { ConvexError, v, type GenericValidator } from "convex/values";
import { paginationOptsValidator, type PaginationResult } from "convex/server";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  isManagerRole,
  isOwnerRole,
  operationalRoles,
} from "../auth/rolePermissions";
import {
  cancellationPeople,
  cancellationRoute,
  cancellationSetting,
} from "./cancellationRouting";
import {
  bagResolvedItemValidator,
  type BagResolvedItem,
} from "../catalog/bagContracts";
import { isValidSaleQuantity } from "../catalog/saleQuantity";
import type { ChangedItem } from "./changesContracts";

const scope = { credential: v.string(), unit: v.literal("matriz") };
export type CancellationOrigin = "delivery" | "pickup" | "table" | "counter";
export type CancellationRecord = {
  change: Doc<"orderChanges">;
  number: string | null;
  customer: string | null;
  origin: CancellationOrigin | null;
  originalItems: ChangedItem[];
  snapshotAvailable: boolean;
  responseUnread?: boolean;
};
type Context = QueryCtx | MutationCtx;
async function authorizeOwn(ctx: Context, credential: string, unit: "matriz") {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !(operationalRoles as readonly string[]).includes(session.operator.role) ||
    (!session.units.includes(unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
async function authorize(ctx: Context, credential: string, unit: "matriz") {
  const actor = await authorizeOwn(ctx, credential, unit);
  if (!isManagerRole(actor.role)) throw new ConvexError("client_forbidden");
  return actor;
}
function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}
function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
function matchesSnapshot<T extends GenericValidator>(
  value: unknown,
  validator: T,
): value is T["type"] {
  if (value === undefined) return validator.isOptional === "optional";
  switch (validator.kind) {
    case "null":
      return value === null;
    case "string":
      return typeof value === "string";
    case "float64":
      return finite(value);
    case "boolean":
      return typeof value === "boolean";
    case "literal":
      return value === validator.value;
    case "id":
      return text(value) !== null;
    case "array":
      return (
        Array.isArray(value) &&
        value.every((item) => matchesSnapshot(item, validator.element))
      );
    case "union":
      return validator.members.some((member: GenericValidator) =>
        matchesSnapshot(value, member),
      );
    case "object": {
      const row = object(value);
      return Boolean(
        row &&
        Object.keys(row).every((key) => key in validator.fields) &&
        (
          Object.entries(validator.fields) as [string, GenericValidator][]
        ).every(([key, field]) => matchesSnapshot(row[key], field)),
      );
    }
    default:
      return false;
  }
}
function configuration(value: unknown): BagResolvedItem | undefined {
  const item = object(value);
  // This is a server-written historical snapshot, never a fresh catalog quote.
  if (
    !item ||
    !matchesSnapshot(item, bagResolvedItemValidator) ||
    !text(item.itemKey) ||
    !text(item.productId) ||
    !text(item.name) ||
    !finite(item.quantity) ||
    !isValidSaleQuantity(
      item.quantity,
      item.saleUnit === "kg" ? "kg" : undefined,
    ) ||
    !finite(item.unitCents) ||
    !Number.isSafeInteger(item.unitCents) ||
    item.unitCents < 0 ||
    !Array.isArray(item.complements) ||
    typeof item.note !== "string"
  )
    return undefined;
  return item;
}
export function cancellationRecord(
  change: Doc<"orderChanges">,
): CancellationRecord {
  const unavailable: CancellationRecord = {
    change,
    number: null,
    customer: null,
    origin: null,
    originalItems: [],
    snapshotAvailable: false,
  };
  try {
    const saved = object(JSON.parse(change.before));
    const source = object(saved?.source);
    const row = object(source?.row);
    const id =
      change.order.kind === "catalog"
        ? change.order.requestId
        : change.order.pedidoId;
    if (!row || row._id !== id || row.unit !== change.unit) return unavailable;
    if (change.order.kind === "catalog") {
      const adjusted = object(row.adjusted);
      const bag = object(row.bag);
      const rawItems = adjusted ? adjusted.items : bag?.items;
      const contact = object(row.contact);
      const delivery = object(row.delivery);
      if (!Array.isArray(rawItems) || !contact || !delivery) return unavailable;
      const items = rawItems.map(configuration);
      if (items.some((item) => !item)) return unavailable;
      return {
        change,
        number: finite(row.protocolNumber)
          ? `#${String(row.protocolNumber).padStart(6, "0")}`
          : null,
        customer: text(contact.name),
        origin:
          delivery.fulfillment === "delivery" ||
          delivery.fulfillment === "pickup"
            ? delivery.fulfillment
            : null,
        originalItems: items.map((item): ChangedItem => ({
          key: item!.itemKey,
          productId: item!.productId,
          name: item!.name,
          quantity: item!.quantity,
          unitCents: item!.unitCents,
          note: item!.note,
          ...(item!.saleUnit ? { saleUnit: item!.saleUnit } : {}),
          configuration: item!,
        })),
        snapshotAvailable: true,
      };
    }
    if (!Array.isArray(source?.items)) return unavailable;
    const originalItems: ChangedItem[] = [];
    for (const candidate of source.items) {
      const item = object(candidate);
      if (!item || item.pedidoId !== id || item.unit !== change.unit)
        return unavailable;
      if (item.statusEntidade !== "ativo") continue;
      if (
        !text(item._id) ||
        !text(item.produtoId) ||
        !text(item.nomeProdutoSnapshot) ||
        !finite(item.quantidade) ||
        item.quantidade <= 0 ||
        !finite(item.subtotal)
      )
        return unavailable;
      const configured = configuration(item.configurationSnapshot);
      if (item.configurationSnapshot !== undefined && !configured)
        return unavailable;
      const saleUnit =
        configured?.saleUnit ??
        change.items.find((line) => line.key === item._id)?.saleUnit;
      const unitCents =
        saleUnit === "kg"
          ? (configured?.unitCents ??
            (finite(item.precoProdutoSnapshot)
              ? Math.round(item.precoProdutoSnapshot * 100)
              : NaN))
          : Math.round((item.subtotal * 100) / item.quantidade);
      if (
        !isValidSaleQuantity(item.quantidade, saleUnit) ||
        !Number.isSafeInteger(unitCents) ||
        unitCents < 0
      )
        return unavailable;
      const note =
        typeof item.observacaoItem === "string"
          ? item.observacaoItem
          : (configured?.note ?? "");
      originalItems.push({
        key: item._id as string,
        productId: item.produtoId as ChangedItem["productId"],
        name: item.nomeProdutoSnapshot as string,
        quantity: item.quantidade,
        unitCents,
        note,
        ...(saleUnit ? { saleUnit } : {}),
        ...(configured
          ? {
              configuration: {
                ...configured,
                quantity: item.quantidade,
                unitCents,
                totalCents: Math.round(item.subtotal * 100),
                note,
              },
            }
          : {}),
      });
    }
    return {
      change,
      number: text(row.numero) ? `#${row.numero}` : null,
      customer: text(row.clienteNomeSnapshot),
      origin:
        row.modalidadeAtendimento === "delivery"
          ? "delivery"
          : row.modalidadeAtendimento === "retirada"
            ? "pickup"
            : row.modalidadeAtendimento === "mesa"
              ? "table"
              : row.modalidadeAtendimento === "balcao" ||
                  row.modalidadeAtendimento === "consumo_local"
                ? "counter"
                : null,
      originalItems,
      snapshotAvailable: true,
    };
  } catch {
    return unavailable;
  }
}

// Central and its counters project the same IDs; no second request/status is stored.
export function cancellationChanges(ctx: Context, unit: "matriz") {
  return ctx.db
    .query("orderChanges")
    .withIndex("by_state", (q) => q.eq("unit", unit))
    .filter((q) => q.eq(q.field("cancelAll"), true))
    .collect();
}
export const snapshot = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args.credential, args.unit);
    const pending = await ctx.db
      .query("orderChanges")
      .withIndex("by_state", (q) =>
        q.eq("unit", args.unit).eq("state", "pending"),
      )
      .filter((q) => q.eq(q.field("cancelAll"), true))
      .collect();
    return { count: pending.length };
  },
});
export const list = query({
  args: {
    ...scope,
    state: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args): Promise<PaginationResult<CancellationRecord>> => {
    await authorize(ctx, args.credential, args.unit);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("change_invalid");
    const result = await ctx.db
      .query("orderChanges")
      .withIndex("by_state", (q) =>
        q.eq("unit", args.unit).eq("state", args.state),
      )
      .order("desc")
      .filter((q) => q.eq(q.field("cancelAll"), true))
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map(cancellationRecord) };
  },
});
export const detail = query({
  args: { ...scope, changeId: v.id("orderChanges") },
  handler: async (ctx, args): Promise<CancellationRecord | null> => {
    await authorize(ctx, args.credential, args.unit);
    const change = await ctx.db.get(args.changeId);
    return change?.unit === args.unit && change.cancelAll
      ? cancellationRecord(change)
      : null;
  },
});

export const options = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorizeOwn(ctx, args.credential, args.unit);
    const [setting, people] = await Promise.all([
      cancellationSetting(ctx, args.unit),
      cancellationPeople(ctx, args.unit),
    ]);
    let routing: Awaited<ReturnType<typeof cancellationRoute>> | null = null;
    if (people.length) routing = await cancellationRoute(ctx, args.unit);
    return {
      actorId: actor._id,
      canConfigure: isManagerRole(actor.role),
      version: setting?.version ?? 0,
      primaryRole: setting?.primaryRole ?? ("gerente" as const),
      primaryId: setting?.primaryId,
      substituteId: setting?.substituteId,
      people: people.map((p) => ({ id: p._id, name: p.name, role: p.role })),
      routing,
    };
  },
});
export const saveSettings = mutation({
  args: {
    ...scope,
    primaryRole: v.union(v.literal("gerente"), v.literal("proprietario")),
    primaryId: v.optional(v.id("operators")),
    substituteId: v.optional(v.id("operators")),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("change_invalid");
    const saved = await cancellationSetting(ctx, args.unit);
    const fingerprint = JSON.stringify([
      actor._id,
      args.primaryRole,
      args.primaryId,
      args.substituteId,
      args.expectedVersion,
    ]);
    if (
      saved?.operationId === args.operationId &&
      saved.updatedBy === actor._id
    ) {
      if (saved.operationFingerprint !== fingerprint)
        throw new ConvexError("change_conflict");
      return { version: saved.version };
    }
    if ((saved?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("cancellation_settings_conflict");
    const people = await cancellationPeople(ctx, args.unit);
    const primary = people.find((p) => p._id === args.primaryId),
      substitute = people.find((p) => p._id === args.substituteId);
    if (
      (args.primaryId &&
        (!primary ||
          (args.primaryRole === "gerente"
            ? primary.role !== "gerente"
            : !isOwnerRole(primary.role)))) ||
      (args.substituteId && !substitute) ||
      (args.primaryId && args.primaryId === args.substituteId)
    )
      throw new ConvexError("cancellation_responsible_unavailable");
    const value = {
      unit: args.unit,
      primaryRole: args.primaryRole,
      primaryId: args.primaryId,
      substituteId: args.substituteId,
      version: args.expectedVersion + 1,
      updatedBy: actor._id,
      updatedAt: Date.now(),
      operationId: args.operationId,
      operationFingerprint: fingerprint,
    };
    if (saved) await ctx.db.patch(saved._id, value);
    else await ctx.db.insert("cancellationSettings", value);
    return { version: value.version };
  },
});

export function ownCancellationChanges(
  ctx: Context,
  unit: "matriz",
  actorId: Id<"operators">,
) {
  return ctx.db
    .query("orderChanges")
    .withIndex("by_requester", (q) =>
      q.eq("unit", unit).eq("requested.actor.operatorId", actorId),
    )
    .filter((q) => q.eq(q.field("cancelAll"), true))
    .collect();
}
export function cancellationHasResponse(change: Doc<"orderChanges">) {
  return (
    change.cancelAll &&
    change.state !== "pending" &&
    Boolean(change.decided) &&
    change.decided!.actor.operatorId !== change.requested.actor.operatorId
  );
}
export async function cancellationResponseUnread(
  ctx: Context,
  change: Doc<"orderChanges">,
) {
  if (!cancellationHasResponse(change)) return false;
  const receipt = await ctx.db
    .query("administrativeReceipts")
    .withIndex("by_unit_key", (q) =>
      q.eq("unit", change.unit).eq("key", "cancellation:" + change._id),
    )
    .filter((q) =>
      q.and(
        q.eq(q.field("operatorId"), change.requested.actor.operatorId),
        q.eq(q.field("fingerprint"), change.version + ":" + change.state),
      ),
    )
    .first();
  return !receipt?.acknowledgedAt;
}
export const mineSnapshot = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorizeOwn(ctx, args.credential, args.unit);
    const rows = await ownCancellationChanges(ctx, args.unit, actor._id);
    const unread = [] as {
      id: Id<"orderChanges">;
      number: string | null;
      state: "approved" | "rejected";
      at: number;
    }[];
    for (const row of rows)
      if (await cancellationResponseUnread(ctx, row))
        unread.push({
          id: row._id,
          number: cancellationRecord(row).number,
          state: row.state as "approved" | "rejected",
          at: row.decided!.at,
        });
    unread.sort((a, b) => b.at - a.at);
    return {
      pending: rows.filter((r) => r.state === "pending").length,
      unread: unread.length,
      first: unread.length ? unread[0] : null,
    };
  },
});
export const mineList = query({
  args: {
    ...scope,
    state: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args): Promise<PaginationResult<CancellationRecord>> => {
    const actor = await authorizeOwn(ctx, args.credential, args.unit);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("change_invalid");
    const result = await ctx.db
      .query("orderChanges")
      .withIndex("by_requester", (q) =>
        q.eq("unit", args.unit).eq("requested.actor.operatorId", actor._id),
      )
      .filter((q) =>
        q.and(
          q.eq(q.field("cancelAll"), true),
          q.eq(q.field("state"), args.state),
        ),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (row) => ({
          ...cancellationRecord(row),
          responseUnread: await cancellationResponseUnread(ctx, row),
        })),
      ),
    };
  },
});
export const mineDetail = query({
  args: { ...scope, changeId: v.id("orderChanges") },
  handler: async (ctx, args): Promise<CancellationRecord | null> => {
    const actor = await authorizeOwn(ctx, args.credential, args.unit),
      row = await ctx.db.get(args.changeId);
    if (
      !row ||
      row.unit !== args.unit ||
      !row.cancelAll ||
      row.requested.actor.operatorId !== actor._id
    )
      return null;
    return {
      ...cancellationRecord(row),
      responseUnread: await cancellationResponseUnread(ctx, row),
    };
  },
});
export const readResponse = mutation({
  args: {
    ...scope,
    changeId: v.id("orderChanges"),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeOwn(ctx, args.credential, args.unit),
      row = await ctx.db.get(args.changeId);
    if (
      !row ||
      row.unit !== args.unit ||
      row.requested.actor.operatorId !== actor._id ||
      !cancellationHasResponse(row)
    )
      throw new ConvexError("client_forbidden");
    if (row.version !== args.expectedVersion)
      throw new ConvexError("change_conflict");
    const key = "cancellation:" + row._id,
      fingerprint = row.version + ":" + row.state;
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
