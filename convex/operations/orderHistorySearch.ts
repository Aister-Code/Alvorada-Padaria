import { ConvexError } from "convex/values";
import { paginationOptsValidator, type PaginationResult } from "convex/server";
import { query, type QueryCtx } from "../_generated/server";
import { authorize } from "../venda/presencialUtils";
import { presencialSection } from "../venda/presencialClassification";
import { currentReceipt } from "../catalog/requests";
import type { BasketOrder } from "./basketContracts";
import { basketOrder } from "./basketContracts";
import { projectOrderSearch } from "./orderSearch";
import {
  normalizeOrderSearch,
  orderContactMatchRank,
} from "./orderCardHelpers";
import {
  historyFilters,
  historyScope,
  historySource,
  type HistoryPage,
  type HistorySearchRow,
} from "./historySearchContracts";
import type { OrderSearchScope } from "./orderSearchContracts";
import {
  matchOrderProducts,
  readOrderSearchProducts,
} from "./orderProductSearch";

type Fact = {
  id: string;
  at: number;
  order: BasketOrder | null;
  action: string;
  actor: string;
};
const actionNames: Record<string, string> = {
  receive: "Pagamento recebido",
  receive_supplement: "Pagamento complementar recebido",
  correct_receipt: "Recebimento corrigido",
  refunded: "Reembolso registrado",
  pedido_criado: "Pedido aberto",
  item_adicionado: "Item adicionado",
  item_removido: "Item removido",
  pedido_alterado: "Pedido atualizado",
  pedido_transferido: "Atendimento transferido",
  pedido_pronto: "Preparo concluído",
  pedido_entregue: "Pedido entregue",
  pedido_cancelado: "Pedido cancelado",
  print: "Pedido impresso",
  approved: "Alteração autorizada",
  rejected: "Alteração recusada",
  requested: "Alteração solicitada",
  start: "Preparo iniciado",
  complete: "Preparo concluído",
};
export function activityDateMatches(search: string, at: number) {
  const term = search.trim();
  const iso = /^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}$/.test(term);
  if (!iso && !/^\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?$/.test(term)) return null;
  const raw = term.split(/[/.-]/).map(Number);
  const parts = iso ? [raw[2], raw[1], raw[0]] : raw;
  const date = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Manaus",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(at);
  const value = (kind: string) =>
    Number(date.find((p) => p.type === kind)?.value);
  return (
    parts[0] === value("day") &&
    parts[1] === value("month") &&
    (parts.length === 2 ||
      (parts[2] < 100 ? 2000 + parts[2] : parts[2]) === value("year"))
  );
}
function orderFromKey(ctx: QueryCtx, key: string): BasketOrder | null {
  const colon = key.indexOf(":"),
    kind = key.slice(0, colon),
    id = key.slice(colon + 1);
  if (kind === "catalog") {
    const requestId = ctx.db.normalizeId("catalogOrderRequests", id);
    return requestId ? { kind: "catalog", requestId } : null;
  }
  if (kind === "pdv" || kind === "presencial") {
    const pedidoId = ctx.db.normalizeId("pedidos", id);
    return pedidoId ? { kind: "presencial", pedidoId } : null;
  }
  return null;
}
async function destination(
  ctx: QueryCtx,
  scope: { credential: string; unit: string },
  order: BasketOrder,
) {
  let context: OrderSearchScope["context"] = "catalog",
    modality = "Delivery";
  if (order.kind === "presencial") {
    const row = await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== scope.unit) return null;
    context = row.encomenda
      ? "encomendas"
      : (presencialSection(row) ?? "catalog");
    modality = row.encomenda
      ? "Encomendas"
      : row.modalidadeAtendimento === "mesa"
        ? "Mesas"
        : row.modalidadeAtendimento === "delivery"
          ? "Delivery"
          : row.modalidadeAtendimento === "retirada"
            ? "Retirada"
            : "Balcão";
  } else {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== scope.unit) return null;
    modality =
      currentReceipt(row).delivery.fulfillment === "pickup"
        ? "Retirada"
        : "Delivery";
  }
  const targetScope: OrderSearchScope = {
    credential: scope.credential,
    unit: scope.unit,
    mode: "atendimento",
    context,
  };
  const entry = await projectOrderSearch(ctx, targetScope, order);
  return entry ? { entry, scope: targetScope, modality } : null;
}
export const resolve = query({
  args: { ...historyScope, order: basketOrder },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return destination(ctx, args, args.order);
  },
});

/** Independent indexed streams retain native cursors. The client merges their safe temporal prefix. */
export const search = query({
  args: {
    ...historyScope,
    ...historyFilters,
    source: historySource,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args): Promise<HistoryPage> => {
    await authorize(ctx, args);
    const term = normalizeOrderSearch(args.search);
    if (
      (args.from !== undefined && !Number.isFinite(args.from)) ||
      (args.to !== undefined && !Number.isFinite(args.to)) ||
      (args.from !== undefined && args.to !== undefined && args.from > args.to)
    )
      throw new ConvexError("tracking_invalid_search");
    const options = {
      ...args.paginationOpts,
      numItems: Math.min(50, Math.max(1, args.paginationOpts.numItems)),
      maximumBytesRead: 1_000_000,
    };
    let facts: Fact[] = [],
      isDone = true,
      continueCursor = "";
    async function read<T>(
      promise: Promise<PaginationResult<T>>,
      toFact: (row: T) => Fact,
    ) {
      const data = await promise;
      facts = data.page.map(toFact);
      ({ isDone, continueCursor } = data);
    }
    const lower = args.from ?? 0,
      upper = args.to ?? 8_640_000_000_000_000;
    const iso = (at: number) =>
      new Date(Math.min(at, 253402300799999)).toISOString();
    const key = (value: string) => orderFromKey(ctx, value);
    switch (args.source) {
      case "created":
        await read(
          ctx.db
            .query("pedidos")
            .withIndex("by_unit_data", (q) =>
              q
                .eq("unit", args.unit)
                .gte("dataAbertura", iso(lower))
                .lte("dataAbertura", iso(upper)),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: Date.parse(r.dataAbertura),
            order: { kind: "presencial", pedidoId: r._id },
            action: "Pedido aberto",
            actor: r.operadorAberturaNomeSnapshot,
          }),
        );
        break;
      case "native":
        await read(
          ctx.db
            .query("eventosPedido")
            .withIndex("by_unit_data", (q) =>
              q
                .eq("unit", args.unit)
                .gte("timestamp", iso(lower))
                .lte("timestamp", iso(upper)),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: Date.parse(r.timestamp),
            order: { kind: "presencial", pedidoId: r.pedidoId },
            action: actionNames[r.tipo] ?? "Pedido atualizado",
            actor: r.operadorNomeSnapshot,
          }),
        );
        break;
      case "catalog":
        if (args.unit !== "matriz") break;
        await read(
          ctx.db
            .query("catalogOrderRequests")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", "matriz")
                .gte("submittedAt", lower)
                .lte("submittedAt", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.submittedAt,
            order: { kind: "catalog", requestId: r._id },
            action: "Pedido recebido",
            actor: "Cliente",
          }),
        );
        break;
      case "accepted":
        if (args.unit !== "matriz") break;
        await read(
          ctx.db
            .query("catalogOperationalOrderEvents")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", "matriz")
                .gte("timestamp", lower)
                .lte("timestamp", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.timestamp,
            order:
              args.unit === "matriz"
                ? { kind: "catalog", requestId: r.requestId }
                : null,
            action: "Pedido aceito",
            actor: r.actor.name,
          }),
        );
        break;
      case "preparation":
        if (args.unit !== "matriz") break;
        await read(
          ctx.db
            .query("catalogPreparationEvents")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", "matriz")
                .gte("timestamp", lower)
                .lte("timestamp", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.timestamp,
            order:
              args.unit === "matriz"
                ? { kind: "catalog", requestId: r.requestId }
                : null,
            action: actionNames[r.action],
            actor: r.actor.name,
          }),
        );
        break;
      case "finance":
        await read(
          ctx.db
            .query("orderFinancialEvents")
            .withIndex("by_unit_at", (q) =>
              q.eq("unit", args.unit).gte("at", lower).lte("at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.at,
            order: key(r.orderKey),
            action: actionNames[r.action] ?? "Movimentação financeira",
            actor: r.actor.name,
          }),
        );
        break;
      case "conference":
        await read(
          ctx.db
            .query("orderConferenceEvents")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", args.unit)
                .gte("fact.at", lower)
                .lte("fact.at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.fact.at,
            order: key(r.orderKey),
            action: actionNames[r.action] ?? "Conferência atualizada",
            actor: r.fact.actor.name,
          }),
        );
        break;
      case "changes":
        if (args.unit !== "matriz") break;
        await read(
          ctx.db
            .query("orderChangeEvents")
            .withIndex("by_unit_activity", (q) =>
              q.eq("unit", "matriz").gte("at", lower).lte("at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.at,
            order: key(r.orderKey),
            action: actionNames[r.action] ?? "Pedido atualizado",
            actor: r.actor.name,
          }),
        );
        break;
      case "corrections":
        await read(
          ctx.db
            .query("orderCorrectionTaskEvents")
            .withIndex("by_unit_time", (q) =>
              q
                .eq("unit", args.unit)
                .gte("fact.at", lower)
                .lte("fact.at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.fact.at,
            order: key(r.orderKey),
            action: "Correção ou troca registrada",
            actor: r.fact.actor.name,
          }),
        );
        break;
      case "returns":
        await read(
          ctx.db
            .query("orderSectorReturnEvents")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", args.unit)
                .gte("fact.at", lower)
                .lte("fact.at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.fact.at,
            order: r.order,
            action: "Retorno de etapa registrado",
            actor: r.fact.actor.name,
          }),
        );
        break;
      case "basket":
        await read(
          ctx.db
            .query("orderBasketEvents")
            .withIndex("by_unit_activity", (q) =>
              q.eq("unit", args.unit).gte("at", lower).lte("at", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.at,
            order: key(r.orderKey),
            action: "Cestinha atualizada",
            actor: r.actor.name,
          }),
        );
        break;
      case "dispatch":
        await read(
          ctx.db
            .query("orderDispatchEvents")
            .withIndex("by_unit_activity", (q) =>
              q
                .eq("unit", args.unit)
                .gte("timestamp", lower)
                .lte("timestamp", upper),
            )
            .order("desc")
            .paginate(options),
          (r) => ({
            id: r._id,
            at: r.timestamp,
            order: r.order,
            action: "Entrega atualizada",
            actor: r.actor.name,
          }),
        );
        break;
    }
    const itemTextCache = new Map<
      string,
      Awaited<ReturnType<typeof readOrderSearchProducts>>
    >();
    const page: HistorySearchRow[] = [],
      cache = new Map<string, Awaited<ReturnType<typeof destination>>>();
    for (const fact of facts) {
      if (!fact.order || !Number.isFinite(fact.at)) continue;
      const id = JSON.stringify(fact.order);
      if (!cache.has(id))
        cache.set(id, await destination(ctx, args, fact.order));
      const projected = cache.get(id);
      if (!projected) continue;
      const dateMatch = activityDateMatches(args.search, fact.at);
      if (dateMatch === false) continue;
      if (
        term &&
        dateMatch !== true &&
        orderContactMatchRank(
          args.search,
          projected.entry.name,
          projected.entry.summary.phone,
          projected.entry.protocol,
        ) === null
      ) {
        let items = itemTextCache.get(id);
        if (!itemTextCache.has(id)) {
          items = await readOrderSearchProducts(
            ctx,
            args.unit,
            fact.order,
            true,
          );
          itemTextCache.set(id, items);
        }
        if (!matchOrderProducts(items ?? [], args.search)) continue;
      }
      page.push({
        ...projected,
        id: fact.id,
        at: fact.at,
        action: fact.action,
        actor: fact.actor,
      });
    }
    return {
      page: [
        {
          rows: page,
          watermark: facts.length
            ? Math.min(...facts.map((f) => (Number.isFinite(f.at) ? f.at : 0)))
            : null,
        },
      ],
      isDone,
      continueCursor,
    };
  },
});
