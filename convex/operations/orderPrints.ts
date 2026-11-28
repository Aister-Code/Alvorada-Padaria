import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { basketOrder, type BasketOrder } from "./basketContracts";
import {
  authorizeProductionPrinter,
  authorizeProductionPrintHistory,
  conferenceForOrder,
  conferenceKey,
} from "./fulfillment";
import { currentReceipt } from "../catalog/requests";
import { recipe } from "../catalog/preparationRecipe";
import { productionSectorFor } from "../catalog/attendanceContracts";
import {
  isValidSaleQuantity,
  formatSaleQuantity,
} from "../catalog/saleQuantity";
import {
  preliminaryPrintDocument,
  orderPrintHistoryEvent,
  type PreliminaryPrintStage,
  type OrderPrintHistoryEvent,
} from "./orderPrintContracts";

type Ctx = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string(), order: basketOrder };
async function registered(ctx: Ctx, unit: string, order: BasketOrder) {
  const row =
    order.kind === "catalog"
      ? await ctx.db.get(order.requestId)
      : await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit)
    throw new ConvexError("order_print_unavailable");
  return row;
}
const unavailable = () => {
  throw new ConvexError("order_print_unavailable");
};
async function source(ctx: Ctx, unit: string, order: BasketOrder) {
  await registered(ctx, unit, order);
  const items: {
    name: string;
    quantity: number;
    saleUnit?: "unidade" | "kg";
    sector: "cozinha" | "atendimento";
    details: string[];
  }[] = [];
  const products: unknown[] = [];
  const routed = async (
    productId: Doc<"products">["_id"],
    categoryId?: Doc<"categories">["_id"],
  ) => {
    const product = await ctx.db.get(productId);
    const category = product ? await ctx.db.get(product.categoryId) : null;
    if (!product || !category || (categoryId && category._id !== categoryId))
      return unavailable();
    const sector = productionSectorFor(product, category);
    if (!sector) return unavailable();
    products.push({ product, category });
    return { sector, saleUnit: product.saleUnit };
  };
  const configuredDetails = (item: Parameters<typeof recipe>[0]) => {
    const r = recipe(item);
    return [
      r.size ? `${r.sizeLabel}: ${r.size}` : "",
      r.border ?? "",
      ...r.compositions.map((c) =>
        [c.label, c.description].filter(Boolean).join(": "),
      ),
      ...r.sections.flatMap(
        (s) =>
          [s.label, s.description, ...s.additions, ...s.removals].filter(
            Boolean,
          ) as string[],
      ),
      r.note,
    ].filter(Boolean);
  };
  let number: string,
    label: string,
    preliminary: PreliminaryPrintStage,
    snapshot: unknown;
  if (order.kind === "catalog") {
    const row = (await ctx.db.get(order.requestId))!;
    const accepted = await ctx.db
      .query("catalogOperationalOrders")
      .withIndex("by_request", (q) => q.eq("requestId", row._id))
      .first();
    if (row.cancelled || row.acceptedOrderId || row.attendanceState || accepted)
      return unavailable();
    const receipt = currentReceipt(row);
    number = receipt.protocol;
    label =
      receipt.delivery.fulfillment === "delivery"
        ? "Entrega"
        : "Retirada no balcão";
    preliminary = "awaiting_acceptance";
    snapshot = receipt;
    for (const item of receipt.bag.items) {
      const route = await routed(item.productId, item.categoryId);
      if (!isValidSaleQuantity(item.quantity, item.saleUnit ?? route.saleUnit))
        return unavailable();
      items.push({
        name: item.name,
        quantity: item.quantity,
        saleUnit: item.saleUnit ?? route.saleUnit,
        sector: route.sector,
        details: configuredDetails(item),
      });
    }
  } else {
    const row = (await ctx.db.get(order.pedidoId))!;
    if (
      row.adjustmentCancelled ||
      row.statusEntidade !== "ativo" ||
      !["aberto", "reaberto"].includes(row.status)
    )
      return unavailable();
    const rows = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect()
    ).filter((i) => i.statusEntidade === "ativo");
    if (
      rows.some(
        (i) =>
          i.unit !== unit ||
          i.presencialSentAt !== undefined ||
          i.presencialCompletedAt !== undefined ||
          i.statusProducao !== "aguardando",
      )
    )
      return unavailable();
    number = `#${row.numero}`;
    label =
      row.modalidadeAtendimento === "mesa"
        ? `Mesa ${row.mesaNumeroSnapshot ?? row.mesaId ?? ""}`
        : row.modalidadeAtendimento === "delivery"
          ? "Entrega"
          : "Balcão";
    preliminary = "awaiting_forwarding";
    snapshot = { row, rows };
    for (const item of rows) {
      const route = await routed(item.produtoId);
      if (
        !isValidSaleQuantity(
          item.quantidade,
          item.configurationSnapshot?.saleUnit ?? route.saleUnit,
        )
      )
        return unavailable();
      const details = item.configurationSnapshot
        ? configuredDetails(item.configurationSnapshot)
        : [];
      const note =
        item.observacaoItem ?? item.catalogSnapshot?.customerNote ?? "";
      items.push({
        name: item.nomeProdutoSnapshot,
        quantity: item.quantidade,
        saleUnit: item.configurationSnapshot?.saleUnit ?? route.saleUnit,
        sector: route.sector,
        details: [
          ...details,
          item.catalogSnapshot?.selectedOption?.label ?? "",
          ...(item.catalogSnapshot?.complements?.map(
            (p) => `${formatSaleQuantity(p.quantity)} ${p.itemNameSnapshot}`,
          ) ??
            item.adicionais?.map(
              (p) => `${formatSaleQuantity(p.quantidade)} ${p.nomeSnapshot}`,
            ) ??
            []),
          item.catalogSnapshot?.upgrade?.nameSnapshot ?? "",
          details.includes(note) ? "" : note,
        ].filter(Boolean),
      });
    }
  }
  if (!items.length || items.length > 100) return unavailable();
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify({ snapshot, products })),
  );
  const printFingerprint = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const last = await ctx.db
    .query("orderPrintEmissions")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceKey(order)),
    )
    .order("desc")
    .first();
  const version = last
    ? last.sourceFingerprint === printFingerprint
      ? last.version
      : last.version + 1
    : 1;
  return { number, label, preliminary, items, printFingerprint, version };
}
export const context = query({
  args: scope,
  returns: v.union(
    v.object({ version: v.number(), printFingerprint: v.string() }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    if (!(await authorizeProductionPrinter(ctx, args.credential, args.unit)))
      return null;
    try {
      const current = await source(ctx, args.unit, args.order);
      return {
        version: current.version,
        printFingerprint: current.printFingerprint,
      };
    } catch (error) {
      if (
        error instanceof ConvexError &&
        error.data === "order_print_unavailable"
      )
        return null;
      throw error;
    }
  },
});
export const emit = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    printFingerprint: v.string(),
    operationId: v.string(),
  },
  returns: v.object({
    version: v.number(),
    printDocument: preliminaryPrintDocument,
  }),
  handler: async (ctx, args) => {
    const actor = await authorizeProductionPrinter(
      ctx,
      args.credential,
      args.unit,
    );
    if (!actor) throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !/^[a-f0-9]{64}$/.test(args.printFingerprint) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 1
    )
      throw new ConvexError("order_print_invalid");
    const row = await registered(ctx, args.unit, args.order);
    if (
      ("cancelled" in row && row.cancelled) ||
      ("statusEntidade" in row &&
        (row.statusEntidade !== "ativo" ||
          row.status === "cancelado" ||
          row.adjustmentCancelled))
    )
      return unavailable();
    const fingerprint = JSON.stringify({
      order: args.order,
      version: args.expectedVersion,
      source: args.printFingerprint,
    });
    const previous = await ctx.db
      .query("orderPrintEmissions")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.operationFingerprint !== fingerprint)
        throw new ConvexError("order_print_conflict");
      return { version: previous.version, printDocument: previous.document };
    }
    const current = await source(ctx, args.unit, args.order);
    if (
      current.version !== args.expectedVersion ||
      current.printFingerprint !== args.printFingerprint
    )
      throw new ConvexError("order_print_conflict");
    const document = {
      number: current.number,
      label: current.label,
      version: current.version,
      printedAt: Date.now(),
      printedBy: actor.name,
      numbers: [],
      preliminary: current.preliminary,
      items: current.items,
    };
    await ctx.db.insert("orderPrintEmissions", {
      unit: args.unit,
      order: args.order,
      orderKey: conferenceKey(args.order),
      actorId: actor._id,
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      operationId: args.operationId,
      operationFingerprint: fingerprint,
      sourceFingerprint: current.printFingerprint,
      version: current.version,
      document,
    });
    return { version: current.version, printDocument: document };
  },
});
export const history = query({
  args: scope,
  returns: v.array(orderPrintHistoryEvent),
  handler: async (ctx, args): Promise<OrderPrintHistoryEvent[]> => {
    await authorizeProductionPrintHistory(ctx, args.credential, args.unit);
    await registered(ctx, args.unit, args.order);
    const key = conferenceKey(args.order);
    const preliminary = await ctx.db
      .query("orderPrintEmissions")
      .withIndex("by_order", (q) => q.eq("unit", args.unit).eq("orderKey", key))
      .collect();
    const conference = await conferenceForOrder(ctx, args.unit, args.order);
    const legacy = conference
      ? await ctx.db
          .query("orderConferenceEvents")
          .withIndex("by_order", (q) =>
            q.eq("unit", args.unit).eq("orderKey", key),
          )
          .collect()
      : [];
    return [
      ...legacy
        .filter((event) => event.action === "print")
        .map((event) => ({
          _id: String(event._id),
          action: "print" as const,
          fact: event.fact,
        })),
      ...preliminary.map((event) => ({
        _id: String(event._id),
        action: "print" as const,
        fact: { actor: event.actor, at: event.document.printedAt },
        preliminary: event.document.preliminary,
      })),
    ].sort((a, b) => a.fact.at - b.fact.at || a._id.localeCompare(b._id));
  },
});
