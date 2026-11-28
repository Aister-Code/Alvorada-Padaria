import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { authorize, operation, event } from "../venda/presencialUtils";
import { tableKeys, settings, comandas } from "../venda/mesas";
import { presencialSection } from "../venda/presencialClassification";
import { financialRecord } from "./financeHelpers";
import { conferenceForOrder } from "./fulfillment";
import { readServiceJourney } from "./serviceJourney";
import { operationalModalityLabel } from "./changeFulfillment";
import { paginationOptsValidator } from "convex/server";
import { formatSaleQuantity } from "../catalog/saleQuantity";
const scope = {
  credential: v.string(),
  unit: v.string(),
  pedidoId: v.id("pedidos"),
};
type Scope = { credential: string; unit: string; pedidoId: Id<"pedidos"> };
async function context(ctx: QueryCtx | MutationCtx, args: Scope) {
  const actor = await authorize(ctx, args),
    row = await ctx.db.get(args.pedidoId);
  if (!row || row.unit !== args.unit)
    throw new ConvexError("client_unavailable");
  const order = { kind: "presencial" as const, pedidoId: row._id };
  const candidate =
    args.unit === "matriz" &&
    !row.encomenda &&
    presencialSection(row) === "balcao" &&
    !row.presencialComandaId &&
    row.statusEntidade === "ativo" &&
    !row.adjustmentCancelled &&
    !["cancelado", "pago", "entregue"].includes(row.status);
  const [finance, conference, journey, config, occupied, items] =
    await Promise.all([
      financialRecord(ctx, args.unit, order),
      conferenceForOrder(ctx, args.unit, order),
      candidate ? readServiceJourney(ctx, args.unit, order) : null,
      settings(ctx, args.unit),
      comandas(ctx, args.unit),
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect(),
    ]);
  const eligible =
    candidate &&
    !row.encomenda &&
    presencialSection(row) === "balcao" &&
    !row.presencialComandaId &&
    row.statusEntidade === "ativo" &&
    !row.adjustmentCancelled &&
    ["draft", "open", "preparing", "ready"].includes(journey?.stage ?? "") &&
    !finance?.served &&
    !finance?.finalized &&
    finance?.state !== "finalized" &&
    !conference?.service &&
    !["served", "picked_up"].includes(conference?.state ?? "");
  const busy = new Set(occupied.map((c) => c.tableKey));
  for (const group of config?.groups ?? [])
    if (group.some((k) => busy.has(k))) group.forEach((k) => busy.add(k));
  const available = (config?.activeKeys ?? []).filter(
    (k) => tableKeys.includes(k) && !busy.has(k),
  );
  const fingerprint = JSON.stringify([
    row.modalidadeAtendimento,
    row.status,
    row.totalLiquido,
    row.fulfillmentAdjustment,
    row.adjustmentCancelled,
    finance?.version,
    conference?.version,
    config?.version,
    items.map((i) => [
      i._id,
      i.quantidade,
      i.subtotal,
      i.statusEntidade,
      i.presencialWorkVersion,
      i.statusProducao,
    ]),
  ]);
  return {
    actor,
    row,
    order,
    finance,
    conference,
    journey,
    config,
    items,
    eligible,
    available,
    fingerprint,
  };
}
export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const data = await context(ctx, args);
    return {
      eligible: data.eligible,
      protocol: `#${data.row.numero}`,
      name: data.row.clienteNomeSnapshot ?? "Consumidor final",
      current: data.row.modalidadeAtendimento,
      fingerprint: data.fingerprint,
      tableKeys: data.available,
      tableVersion: data.config?.version ?? 0,
    };
  },
});
/** Native delivery keeps the original audit trail under the same commercial role/unit permission. */
export const deliveryHistory = query({
  args: { ...scope, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const row = await ctx.db.get(args.pedidoId);
    if (!row || row.unit !== args.unit)
      throw new ConvexError("client_unavailable");
    if (row.modalidadeAtendimento !== "delivery" || row.encomenda) return null;
    if (args.paginationOpts.numItems < 1 || args.paginationOpts.numItems > 100)
      throw new ConvexError("change_invalid");
    const result = await ctx.db
      .query("eventosPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
      .order("desc")
      .paginate(args.paginationOpts);
    const items = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
      .collect();
    const page = await Promise.all(
      result.page
        .filter((e) => e.unit === args.unit)
        .map(async (e) => {
          let payload: Record<string, unknown> = {};
          try {
            const parsed = JSON.parse(e.payload ?? "{}");
            if (parsed && typeof parsed === "object") payload = parsed;
          } catch {
            /* Legacy event has no structured detail. */
          }
          const actions: Record<string, string> = {
            item_preparo_iniciado: "Iniciou preparo",
            item_preparo_concluido: "Concluiu preparo",
            item_separacao_concluida: "Concluiu separação",
          };
          const action = actions[e.tipo],
            item =
              typeof payload.itemId === "string"
                ? items.find(
                    (i) => i._id === payload.itemId && i.unit === args.unit,
                  )
                : null;
          const prepared =
            action && item
              ? `${action} · ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} ${item.nomeProdutoSnapshot}`
              : null;
          return {
            id: e._id,
            tipo: e.tipo,
            colaborador: e.operadorNomeSnapshot,
            horario: e.timestamp,
            resumo:
              typeof payload.summary === "string"
                ? payload.summary.slice(0, 1500)
                : prepared,
            tela:
              typeof payload.screen === "string"
                ? payload.screen.slice(0, 80)
                : prepared
                  ? e.tipo === "item_separacao_concluida"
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
    );
    return {
      ...result,
      page,
      previous: items
        .filter((i) => i.unit === args.unit && i.statusEntidade === "cancelado")
        .map((i) => ({
          id: i._id,
          nome: i.nomeProdutoSnapshot,
          quantidade: i.quantidade,
          preco: i.precoProdutoSnapshot,
          subtotal: i.subtotal,
          status: "cancelado",
          observacao: i.observacaoItem,
          adicionais: i.adicionais,
          snapshot: i.catalogSnapshot,
          configuration: i.configurationSnapshot,
        })),
    };
  },
});
export const toTable = mutation({
  args: {
    ...scope,
    tableKey: v.string(),
    expectedFingerprint: v.string(),
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "atendimento_transferido_mesa");
    if (op.previous) return op.previous;
    const data = await context(ctx, args);
    if (!data.eligible) throw new ConvexError("client_forbidden");
    if (args.expectedFingerprint !== data.fingerprint)
      throw new ConvexError("change_conflict");
    if (!data.available.includes(args.tableKey))
      throw new ConvexError("mesas_occupied");
    if (data.items.some((i) => i.unit !== args.unit))
      throw new ConvexError("client_unavailable");
    const now = Date.now(),
      [area, number] = args.tableKey.split(":");
    const forwarded = data.items.some(
      (i) =>
        i.statusEntidade === "ativo" &&
        (i.presencialSentAt !== undefined || i.statusProducao !== "aguardando"),
    );
    const comandaId = await ctx.db.insert("presencialComandas", {
      unit: args.unit,
      tableKey: args.tableKey,
      pedidoId: data.row._id,
      state: "aberta",
      currentRound: forwarded ? 2 : 1,
      version: 1,
    });
    const roundId = await ctx.db.insert("presencialRounds", {
      unit: args.unit,
      comandaId,
      number: 1,
      ...(forwarded ? { registeredAt: now, registeredBy: actor._id } : {}),
    });
    const activeItems = data.items.filter((i) => i.statusEntidade === "ativo");
    const pendingItems = activeItems.filter(
      (i) =>
        i.presencialSentAt === undefined && i.statusProducao === "aguardando",
    );
    const pendingRoundId =
      forwarded && pendingItems.length > 0
        ? await ctx.db.insert("presencialRounds", {
            unit: args.unit,
            comandaId,
            number: 2,
          })
        : roundId;
    for (const item of activeItems)
      await ctx.db.patch(item._id, {
        presencialRoundId: pendingItems.includes(item)
          ? pendingRoundId
          : roundId,
      });
    await ctx.db.patch(data.row._id, {
      presencialComandaId: comandaId,
      modalidadeAtendimento: "mesa",
      mesaId: `${args.unit}:${args.tableKey}`,
      mesaAreaSnapshot: area as "salao" | "calcada",
      mesaNumeroSnapshot: Number(number),
    });
    await event(
      ctx,
      (await ctx.db.get(data.row._id))!,
      actor,
      "pedido_transferido",
      {
        summary: `Atendimento transferido de ${operationalModalityLabel(data.row.modalidadeAtendimento)} para Mesa ${Number(number)} · ${area === "salao" ? "Salão" : "Calçada"}`,
        screen: "Mesas",
        from: data.row.modalidadeAtendimento,
        to: "mesa",
        tableKey: args.tableKey,
        comandaId,
      },
    );
    return op.record(
      { version: 1, comandaId },
      { modalidade: data.row.modalidadeAtendimento, pedidoId: data.row._id },
      { modalidade: "mesa", tableKey: args.tableKey, pedidoId: data.row._id },
    );
  },
});
