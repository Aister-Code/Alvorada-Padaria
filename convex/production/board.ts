import { formatSaleQuantity } from "../catalog/saleQuantity";
import { ConvexError, v } from "convex/values";
import { query, mutation, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  productionStation,
  stationSector,
  type ProductionStation,
} from "./contracts";
import { productionAccess, stationForItem } from "./stations";
import { recipe } from "../catalog/preparationRecipe";
import type { PreparationProduct } from "../catalog/preparationContracts";
import { advancePreparationItem } from "../catalog/preparation";
import { completePresencialItem } from "../venda/presencialPreparation";
import { readPreparationCompletion } from "../operations/preparationCompletion";
import { presencialSection } from "../venda/presencialClassification";
import type { BasketOrder } from "../operations/basketContracts";
import type { OrderCardSummary } from "../operations/orderCardContracts";
import {
  briefItemSummary,
  operationalCardSummary,
  customerSource,
  normalizeOrderSearch,
  matchesOrderContact,
} from "../operations/orderCardHelpers";
import {
  catalogOrderSearchProduct,
  matchOrderProducts,
  presencialOrderSearchProduct,
} from "../operations/orderProductSearch";

const scope = {
  credential: v.string(),
  unit: v.literal("matriz"),
  station: productionStation,
};
export type ProductionViewStation = ProductionStation | "all";
export type ProductionOrigin = "delivery" | "counter" | "table";
export type BoardMember =
  | {
      kind: "catalog";
      orderId: Id<"catalogOperationalOrders">;
      itemKey: string;
      version: number;
    }
  | { kind: "presencial"; itemId: Id<"itensPedido">; version: number };
export type BoardItem = {
  encomendaDueAt?: number;
  id: string;
  orderKey: string;
  orderNumber: string;
  customer: string;
  origin: string;
  station: ProductionStation;
  enteredAt: number;
  state: "pending" | "in_progress";
  product: PreparationProduct;
  members: BoardMember[];
  progress: { complete: number; total: number };
  order?: BasketOrder;
  cardSummary?: OrderCardSummary;
};
// Includes the entire recipe and its snapshot identifiers, excludes only row identity and quantity.
export function recipeSignature(product: PreparationProduct) {
  const { itemKey, quantity, ...choices } = product;
  void itemKey;
  void quantity;
  return JSON.stringify(choices);
}
export function groupBoardItems(items: BoardItem[]) {
  const groups = new Map<string, BoardItem>();
  for (const item of items) {
    const signature = JSON.stringify([
      item.orderKey,
      item.state,
      item.station,
      recipeSignature(item.product),
    ]);
    const group = groups.get(signature);
    if (group) {
      group.product.quantity += item.product.quantity;
      group.members.push(...item.members);
      group.enteredAt = Math.min(group.enteredAt, item.enteredAt);
      if (group.cardSummary)
        group.cardSummary = {
          ...group.cardSummary,
          itemSummary: briefItemSummary([
            {
              name: group.product.name,
              quantity: group.product.quantity,
              saleUnit: group.product.saleUnit,
              detail: group.product.size,
            },
          ]),
        };
    } else
      groups.set(signature, {
        ...item,
        product: { ...item.product },
        members: [...item.members],
      });
  }
  return [...groups.values()].sort(
    (a, b) => a.enteredAt - b.enteredAt || a.id.localeCompare(b.id),
  );
}
export function presencialRecipe(item: Doc<"itensPedido">): PreparationProduct {
  if (item.configurationSnapshot)
    return { ...recipe(item.configurationSnapshot), quantity: item.quantidade };
  const snapshot = item.catalogSnapshot;
  const additions =
    snapshot?.complements?.map(
      (p) => `${formatSaleQuantity(p.quantity)} ${p.itemNameSnapshot}`,
    ) ??
    item.adicionais?.map(
      (p) => `${formatSaleQuantity(p.quantidade)} ${p.nomeSnapshot}`,
    ) ??
    [];
  if (snapshot?.upgrade) additions.push(snapshot.upgrade.nameSnapshot);
  const description = snapshot?.productDescriptionSnapshot ?? "";
  return {
    itemKey: String(item._id),
    productKey: String(item.produtoId),
    name: item.nomeProdutoSnapshot,
    description,
    quantity: item.quantidade,
    saleUnit: snapshot?.saleUnit,
    note: item.observacaoItem ?? snapshot?.customerNote ?? "",
    size: snapshot?.selectedOption?.label ?? null,
    sizeLabel:
      snapshot?.selectedOption?.optionType === "tamanho" ? "Tamanho" : "Opção",
    border: null,
    compositions: description ? [{ label: null, description }] : [],
    sections: additions.length
      ? [{ label: "Adicionais", description: null, additions, removals: [] }]
      : [],
  };
}
async function authorize(
  ctx: QueryCtx,
  args: { credential: string; unit: string; station: ProductionStation },
) {
  const access = await productionAccess(ctx, args);
  if (!access.stations.includes(args.station))
    throw new ConvexError("client_forbidden");
  return access;
}
export const list = query({
  args: {
    ...scope,
    station: v.union(productionStation, v.literal("all")),
    origin: v.optional(
      v.union(v.literal("delivery"), v.literal("counter"), v.literal("table")),
    ),
    state: v.optional(v.union(v.literal("pending"), v.literal("in_progress"))),
    limit: v.number(),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const access = await productionAccess(ctx, args);
    const stations =
      args.station === "all"
        ? access.stations.filter((s) => s !== "separacao")
        : access.stations.filter((s) => s === args.station);
    if (!stations.length) throw new ConvexError("client_forbidden");
    if (
      !Number.isSafeInteger(args.limit) ||
      args.limit < 20 ||
      args.limit > 1000
    )
      throw new ConvexError("production_invalid");
    const term = normalizeOrderSearch(args.search);
    const filtered = Boolean(term || args.origin || args.state);
    const sector =
        args.station === "all" ? "cozinha" : stationSector(args.station),
      active = sector === "cozinha" ? "kitchenActive" : "separationActive";
    const orderSource = ctx.db
      .query("catalogOperationalOrders")
      .withIndex("by_unit_state_time", (q) =>
        q.eq("unit", args.unit).eq("state", "aceito"),
      )
      .filter((q) => q.neq(q.field(active), false))
      .order("asc");
    const orders = filtered
      ? await orderSource.collect()
      : await orderSource.take(args.limit + 1);
    const presencialSource = ctx.db
      .query("itensPedido")
      .withIndex("by_presencial_work", (q) =>
        q
          .eq("unit", args.unit)
          .eq("presencialWorkSector", sector)
          .eq("statusProducao", "em_producao"),
      )
      .order("asc");
    const presencial = filtered
      ? await presencialSource.collect()
      : await presencialSource.take(args.limit + 1);
    const items: BoardItem[] = [];
    const contactMatches = new Map<string, boolean>();
    async function orderContactMatches(order: BasketOrder) {
      if (!term) return true;
      const key = order.kind === "catalog" ? order.requestId : order.pedidoId;
      const cached = contactMatches.get(key);
      if (cached !== undefined) return cached;
      const contact = await customerSource(ctx, args.unit, order);
      const matched = Boolean(
        contact &&
        matchesOrderContact(
          term,
          contact.name,
          contact.phone,
          contact.protocol,
        ),
      );
      contactMatches.set(key, matched);
      return matched;
    }
    let unrouted = 0;
    for (const order of filtered ? orders : orders.slice(0, args.limit)) {
      if (order.cancelled) continue;
      const ref = { kind: "catalog" as const, requestId: order.requestId };
      const origin: ProductionOrigin =
        order.receipt.delivery.fulfillment === "pickup"
          ? "counter"
          : "delivery";
      if (args.origin && args.origin !== origin) continue;
      const request = await ctx.db.get(order.requestId);
      if (
        !request ||
        request.acceptedOrderId !== order._id ||
        request.attendanceState !== "aceito"
      )
        throw new ConvexError("attendance_inconsistent_link");
      const orderMatches = await orderContactMatches(ref);
      for (const route of order.routes) {
        const state = order.workItems?.find(
          (p) => p.itemKey === route.itemKey,
        ) ?? { state: "pending" as const, version: 0 };
        if (route.sector !== sector || state.state === "complete") continue;
        if (args.state && args.state !== state.state) continue;
        const product = order.receipt.bag.items.find(
          (i) => i.itemKey === route.itemKey,
        );
        if (!product) throw new ConvexError("attendance_inconsistent_link");
        if (
          !orderMatches &&
          !matchOrderProducts([catalogOrderSearchProduct(product)], term)
        )
          continue;
        const station = await stationForItem(
          ctx,
          product.productId,
          route.station,
        );
        if (!station) {
          if (access.manager) unrouted++;
          continue;
        }
        if (
          !stations.includes(station) ||
          stationSector(station) !== route.sector
        )
          continue;
        items.push({
          id: `catalog:${order._id}:${route.itemKey}`,
          orderKey: `catalog:${order._id}`,
          orderNumber: order.receipt.protocol,
          customer: order.receipt.contact.name,
          origin:
            order.receipt.delivery.fulfillment === "pickup"
              ? "Cardápio · Retirada"
              : "Delivery",
          station,
          enteredAt: order.acceptedAt,
          state: state.state,
          product: recipe(product),
          members: [
            {
              kind: "catalog",
              orderId: order._id,
              itemKey: route.itemKey,
              version: state.version,
            },
          ],
          progress: {
            complete:
              order.workItems?.filter((p) => p.state === "complete").length ??
              0,
            total: order.routes.length,
          },
          order: ref,
          cardSummary: await operationalCardSummary(ctx, args.unit, ref, [
            {
              name: product.name,
              quantity: product.quantity,
              saleUnit: product.saleUnit,
            },
          ]),
        });
      }
    }
    const orderCache = new Map<Id<"pedidos">, Doc<"pedidos"> | null>();
    for (const item of filtered
      ? presencial
      : presencial.slice(0, args.limit)) {
      if (
        item.statusEntidade !== "ativo" ||
        item.presencialSentAt === undefined
      )
        continue;
      if (!orderCache.has(item.pedidoId))
        orderCache.set(item.pedidoId, await ctx.db.get(item.pedidoId));
      const order = orderCache.get(item.pedidoId);
      const ref = { kind: "presencial" as const, pedidoId: item.pedidoId };
      if (
        !order ||
        order.unit !== args.unit ||
        (!presencialSection(order) &&
          order.modalidadeAtendimento !== "delivery") ||
        order.adjustmentCancelled ||
        ["pago", "cancelado"].includes(order.status)
      )
        continue;
      const origin: ProductionOrigin =
        order.modalidadeAtendimento === "delivery"
          ? "delivery"
          : order.modalidadeAtendimento === "mesa"
            ? "table"
            : "counter";
      if (args.origin && args.origin !== origin) continue;
      if (args.state && args.state !== "in_progress") continue;
      if (
        term &&
        !matchOrderProducts([presencialOrderSearchProduct(item)], term) &&
        !(await orderContactMatches(ref))
      )
        continue;
      const station = await stationForItem(
        ctx,
        item.produtoId,
        item.presencialWorkStation,
      );
      if (!station) {
        if (access.manager) unrouted++;
        continue;
      }
      if (!stations.includes(station) || stationSector(station) !== sector)
        continue;
      const all = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect();
      const sent = all.filter(
        (i) => i.statusEntidade === "ativo" && i.presencialSentAt !== undefined,
      );
      items.push({
        id: `presencial:${item._id}`,
        ...(order.encomenda ? { encomendaDueAt: order.encomenda.dueAt } : {}),
        orderKey: `presencial:${order._id}`,
        orderNumber: order.numero,
        customer:
          order.clienteNomeImpressaoSnapshot ??
          order.clienteNomeSnapshot ??
          "Consumidor final",
        origin:
          order.modalidadeAtendimento === "delivery"
            ? "Delivery"
            : order.modalidadeAtendimento === "mesa"
              ? `Mesa ${order.mesaNumeroSnapshot ?? ""} · ${order.mesaAreaSnapshot === "calcada" ? "Calçada" : "Salão"}`
              : "Balcão",
        station,
        enteredAt: item.presencialSentAt,
        state: "in_progress",
        product: presencialRecipe(item),
        members: [
          {
            kind: "presencial",
            itemId: item._id,
            version: item.presencialWorkVersion ?? 1,
          },
        ],
        progress: {
          complete: sent.filter((i) => i.statusProducao === "pronto").length,
          total: sent.length,
        },
        order: ref,
        cardSummary: await operationalCardSummary(ctx, args.unit, ref, [
          {
            name: item.nomeProdutoSnapshot,
            quantity: item.quantidade,
            saleUnit:
              item.configurationSnapshot?.saleUnit ??
              item.catalogSnapshot?.saleUnit,
          },
        ]),
      });
    }
    const grouped = groupBoardItems(items);
    return {
      items: filtered ? grouped.slice(0, args.limit) : grouped,
      unrouted,
      hasMore: filtered
        ? grouped.length > args.limit
        : orders.length > args.limit || presencial.length > args.limit,
    };
  },
});
const memberValidator = v.union(
  v.object({
    kind: v.literal("catalog"),
    orderId: v.id("catalogOperationalOrders"),
    itemKey: v.string(),
    version: v.number(),
  }),
  v.object({
    kind: v.literal("presencial"),
    itemId: v.id("itensPedido"),
    version: v.number(),
  }),
);
export const advance = mutation({
  args: {
    ...scope,
    members: v.array(memberValidator),
    action: v.union(v.literal("start"), v.literal("complete")),
    requestIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    if (
      !args.members.length ||
      args.members.length > 100 ||
      args.requestIds.length !== args.members.length ||
      args.requestIds.some((id) => !/^[a-f0-9]{64}$/.test(id))
    )
      throw new ConvexError("production_invalid");
    const identities = args.members.map((m) =>
      m.kind === "catalog" ? `${m.orderId}:${m.itemKey}` : m.itemId,
    );
    if (new Set(identities).size !== identities.length)
      throw new ConvexError("production_invalid");
    let group: string | undefined;
    // Validate all references before any write. The entire group commits atomically.
    for (const member of args.members) {
      let station: ProductionStation | null, signature: string;
      if (member.kind === "catalog") {
        const order = await ctx.db.get(member.orderId),
          route = order?.routes.find((r) => r.itemKey === member.itemKey),
          item = order?.receipt.bag.items.find(
            (i) => i.itemKey === member.itemKey,
          );
        if (!order || order.unit !== args.unit || !route || !item)
          throw new ConvexError("client_forbidden");
        station = await stationForItem(ctx, item.productId, route.station);
        signature = `${member.orderId}:${recipeSignature(recipe(item))}`;
      } else {
        const item = await ctx.db.get(member.itemId);
        if (!item || item.unit !== args.unit || args.action !== "complete")
          throw new ConvexError("client_forbidden");
        station = await stationForItem(
          ctx,
          item.produtoId,
          item.presencialWorkStation,
        );
        signature = `${item.pedidoId}:${recipeSignature(presencialRecipe(item))}`;
      }
      if (station !== args.station || (group && group !== signature))
        throw new ConvexError("client_forbidden");
      group = signature;
    }
    for (const [index, member] of args.members.entries()) {
      const sector = stationSector(args.station);
      if (member.kind === "catalog")
        await advancePreparationItem(ctx, {
          credential: args.credential,
          unit: args.unit,
          sector,
          mode: sector === "cozinha" ? "producao" : "atendimento",
          orderId: member.orderId,
          itemKey: member.itemKey,
          expectedVersion: member.version,
          action: args.action,
        });
      else
        await completePresencialItem(ctx, {
          credential: args.credential,
          unit: args.unit,
          sector,
          itemId: member.itemId,
          expectedVersion: member.version,
          requestId: args.requestIds[index],
        });
    }
    const first = args.members[0];
    const source =
      first.kind === "catalog"
        ? await ctx.db.get(first.orderId)
        : await ctx.db.get(first.itemId);
    if (!source) throw new ConvexError("client_unavailable");
    const order =
      "requestId" in source
        ? { kind: "catalog" as const, requestId: source.requestId }
        : { kind: "presencial" as const, pedidoId: source.pedidoId };
    return {
      saved: true,
      completion: await readPreparationCompletion(ctx, args.unit, order),
    };
  },
});
