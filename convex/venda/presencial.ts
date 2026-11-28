import { readQueuePage } from "../operations/filteredQueuePage";
import { formatSaleQuantity } from "../catalog/saleQuantity";
import { internalQuery } from "../_generated/server";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import { hasOperationalRole } from "../auth/rolePermissions";
import { orderNoticeToken } from "../operations/queueNoticeModel";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { query, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { presencialSection as section } from "./presencialClassification";
import { readServiceJourney } from "../operations/serviceJourney";
import { isOpenOrderDraft } from "./orderDraft";
import { financialRecord } from "../operations/financeHelpers";
import { orderedQueuePage, pdvArrival, queueKey, queueOrder } from "../operations/orderQueueOrdering";

const accessArgs = { credential: v.string(), unit: v.string() };
async function authorize(
  ctx: QueryCtx,
  args: { credential: string; unit: string },
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  if (
    !hasOperationalRole(
      resolved.operator,
      ["gerente", "atendente", "caixa"],
      args.unit,
    ) ||
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
}

const finished = (order: Doc<"pedidos">) =>
  order.status === "pago" || order.status === "cancelado";
function summary(order: Doc<"pedidos">, draft = false) {
  return {
    id: order._id,
    numero: order.numero,
    unit: order.unit,
    status: order.status,
    draft,
    modalidade: order.modalidadeAtendimento,
    cliente: order.clienteNomeSnapshot,
    mesaNumero: order.mesaNumeroSnapshot,
    mesaArea: order.mesaAreaSnapshot,
    total: order.totalLiquido,
    abertura: order.dataAbertura,
  };
}
async function getOrder(
  ctx: QueryCtx,
  args: { credential: string; unit: string; pedidoId: Id<"pedidos"> },
) {
  await authorize(ctx, args);
  const order = await ctx.db.get(args.pedidoId);
  if (!order || order.unit !== args.unit || !section(order))
    throw new ConvexError("client_unavailable");
  return order;
}

async function currentSummary(
  ctx: QueryCtx,
  order: Doc<"pedidos">,
  sourceJourney?: Awaited<ReturnType<typeof readServiceJourney>>,
) {
  const ref = { kind: "presencial" as const, pedidoId: order._id };
  const journey =
    sourceJourney === undefined
      ? await readServiceJourney(ctx, order.unit, ref)
      : sourceJourney;
  return {
    paymentAvailable:
      order.status !== "cancelado" ||
      Boolean(await financialRecord(ctx, order.unit, ref)),
    ...summary(order, journey?.stage === "draft"),
    journeyStage: journey?.stage,
    noticeToken: await orderNoticeToken(ctx, order.unit, ref),
    ...(await operationalCardProjection(ctx, order.unit, ref)),
  };
}

/** The selected order remains reactive after leaving the filtered queue. */
export const selectedSummary = query({
  args: { ...accessArgs, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => currentSummary(ctx, await getOrder(ctx, args)),
});

// Separate authenticated read model; no legacy mutation or record is changed.
const listSearchArgs = {
  ...accessArgs,
  view: v.union(
    v.literal("balcao"),
    v.literal("mesa"),
    v.literal("history"),
    v.literal("open"),
    v.literal("preparing"),
    v.literal("ready"),
    v.literal("delivered"),
    v.literal("served"),
    v.literal("completed"),
  ),
  section: v.optional(v.union(v.literal("balcao"), v.literal("mesa"))),
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
  orderBy: v.optional(queueOrder),
};
export const listSource = internalQuery({
  args: { ...listSearchArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const ordered = Boolean(args.orderBy && !args.readAllForNotices && args.view !== "history");
    const result = await readQueuePage(
      ctx.db.query("pedidos").withIndex("by_unit_data", q => q.eq("unit", args.unit)).order("desc"),
      { ...args, readAllForNotices: ordered || args.readAllForNotices },
    );
    const staged = ["open", "preparing", "ready", "delivered", "served", "completed"].includes(args.view);
    const matching = [];
    for (const order of result.page) {
      const kind = section(order);
      if (!kind || (args.section !== undefined && kind !== args.section)) continue;
      const ref = { kind: "presencial" as const, pedidoId: order._id };
      const journey = await readServiceJourney(ctx, args.unit, ref);
      if (journey?.stage === "draft" && args.view !== "history") continue;
      if (journey?.stage !== "draft") {
        if (staged && (order.statusEntidade === "cancelado" || journey?.stage !== args.view)) continue;
        if (!staged && (args.view === "history"
          ? !finished(order)
          : kind !== args.view || finished(order) || (args.view === "mesa" && order.presencialComandaId))) continue;
      }
      if (!(await orderMatchesSearch(ctx, args.unit, ref, args.search))) continue;
      matching.push({ ...queueKey(order._id, pdvArrival(order), order.numero, args.orderBy === "number"),
        order, journey });
    }
    const selected = ordered ? orderedQueuePage(matching, args.paginationOpts) : { ...result, page: matching };
    return {
      ...selected,
      page: await Promise.all(selected.page.map(({ order, journey }) => currentSummary(ctx, order, journey))),
    };
  },
});
export const list = searchableQueue(
  listSearchArgs,
  listSource,
  "venda/presencial:listSource",
  args => Boolean(args.orderBy && args.view !== "history"),
);

export const detail = query({
  args: { ...accessArgs, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => {
    const order = await getOrder(ctx, args);
    const items = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    return {
      ...summary(order, await isOpenOrderDraft(ctx, order)),
      observacoes: order.observacoes,
      formaPagamento: order.formaPagamento,
      fechamento: order.dataFechamento,
      cancelamento: order.dataCancelamento,
      motivoCancelamento: order.motivoCancelamento,
      itens: items
        .filter((item) => item.unit === args.unit)
        .map((item) => ({
          id: item._id,
          nome: item.nomeProdutoSnapshot,
          quantidade: item.quantidade,
          preco: item.precoProdutoSnapshot,
          subtotal: item.subtotal,
          status:
            item.statusEntidade === "cancelado"
              ? "cancelado"
              : item.statusProducao,
          observacao: item.observacaoItem,
          adicionais: item.adicionais,
          snapshot: item.catalogSnapshot,
          configuration: item.configurationSnapshot,
        })),
    };
  },
});

export const events = query({
  args: {
    ...accessArgs,
    pedidoId: v.id("pedidos"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const order = await getOrder(ctx, args);
    const result = await ctx.db
      .query("eventosPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page
          .filter((event) => event.unit === args.unit)
          .map(async (event) => {
            let payload: Record<string, unknown> = {};
            try {
              const value = JSON.parse(event.payload ?? "{}");
              if (value && typeof value === "object") payload = value;
            } catch {
              /* Older events need no summary. */
            }
            const preparationActions: Record<string, string> = {
              item_preparo_iniciado: "Iniciou preparo",
              item_preparo_concluido: "Concluiu preparo",
              item_separacao_concluida: "Concluiu separação",
            };
            const preparationAction = preparationActions[event.tipo];
            let preparationSummary: string | null = null;
            if (preparationAction && typeof payload.itemId === "string") {
              const itemId = ctx.db.normalizeId("itensPedido", payload.itemId);
              const item = itemId ? await ctx.db.get(itemId) : null;
              if (item?.unit === args.unit && item.pedidoId === order._id)
                preparationSummary = `${preparationAction} · ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} ${item.nomeProdutoSnapshot}`;
            }
            return {
              id: event._id,
              tipo: event.tipo,
              colaborador: event.operadorNomeSnapshot,
              horario: event.timestamp,
              resumo:
                typeof payload.summary === "string"
                  ? payload.summary.slice(0, 1500)
                  : preparationSummary,
              tela:
                typeof payload.screen === "string"
                  ? payload.screen.slice(0, 80)
                  : preparationSummary
                    ? event.tipo === "item_separacao_concluida"
                      ? "Separação"
                      : "Preparo"
                    : null,
              valorAntes:
                typeof payload.previousTotalCents === "number"
                  ? payload.previousTotalCents
                  : null,
              valorDepois:
                typeof payload.totalCents === "number"
                  ? payload.totalCents
                  : null,
            };
          }),
      ),
    };
  },
});
