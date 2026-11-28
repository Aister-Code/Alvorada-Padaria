import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { query } from "../_generated/server";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { operationalProgress } from "../catalog/trackingProgress";
import { productionOrderRef, readProductionOrder, readProductionOverview } from "./productionOverview";
import { readServiceJourney } from "../operations/serviceJourney";
import {
  presencialSection,
  pdvDeliveryStage,
} from "../venda/presencialClassification";

// Counts are lower bounds only when an indexed state reaches this read budget.
const limit = 500;
export const orders = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const presencial = {
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    };
    const balcao = { ...presencial };
    const mesas = { ...presencial };
    const pdvDelivery = {
      recebido: 0,
      emPreparo: 0,
      pronto: 0,
      entrega: 0,
      voltaLoja: 0,
      acerto: 0,
      concluido: 0,
      limited: false,
    };
    for (const status of [
      "aberto",
      "reaberto",
      "aguardando",
      "enviado_producao",
      "em_producao",
      "pronto",
      "entregue",
      "pago",
    ]) {
      const rows = await ctx.db
        .query("pedidos")
        .withIndex("by_unit_status", (q) =>
          q.eq("unit", args.unit).eq("status", status),
        )
        .take(limit + 1);
      presencial.limited ||= rows.length > limit;
      balcao.limited ||= rows.length > limit;
      mesas.limited ||= rows.length > limit;
      for (const row of rows.slice(0, limit)) {
        if (
          args.unit === "matriz" &&
          row.modalidadeAtendimento === "delivery" &&
          row.statusEntidade === "ativo" &&
          !row.adjustmentCancelled
        ) {
          const journey = await readServiceJourney(ctx, args.unit, {
            kind: "presencial",
            pedidoId: row._id,
          });
          const stage = pdvDeliveryStage(row, journey?.stage);
          if (stage === "received") pdvDelivery.recebido++;
          else if (stage === "preparing") pdvDelivery.emPreparo++;
          else if (stage === "ready") pdvDelivery.pronto++;
          else if (stage === "delivery") {
            if (journey?.deliveryFollowUp === "returning") pdvDelivery.voltaLoja++;
            else if (journey?.deliveryFollowUp === "settlement") pdvDelivery.acerto++;
            else pdvDelivery.entrega++;
          }
          else if (stage === "completed") pdvDelivery.concluido++;
          pdvDelivery.limited ||= rows.length > limit;
        }
        const section = presencialSection(row);
        if (
          !section ||
          row.statusEntidade === "cancelado" ||
          row.adjustmentCancelled
        )
          continue;
        const group = section === "mesa" ? mesas : balcao;
        const journey = await readServiceJourney(ctx, args.unit, {
          kind: "presencial",
          pedidoId: row._id,
        });
        if (!journey || journey.stage === "draft") continue;
        const stage =
          journey?.stage === "completed"
            ? "concluido"
            : journey?.stage === "delivered" || journey?.stage === "served"
              ? "entregue"
              : journey?.stage === "open"
                ? "aberto"
                : journey?.stage === "ready"
                  ? "pronto"
                  : "emPreparo";
        group[stage]++;
        presencial[stage]++;
      }
    }
    const catalog = {
      recebido: pdvDelivery.recebido,
      aceito: 0,
      emPreparo: pdvDelivery.emPreparo,
      pronto: pdvDelivery.pronto,
      entrega: pdvDelivery.entrega,
      voltaLoja: pdvDelivery.voltaLoja,
      acerto: pdvDelivery.acerto,
      concluido: pdvDelivery.concluido,
      limited: false,
      available: args.unit === "matriz",
    };
    if (catalog.available) {
      const pending = await ctx.db
        .query("catalogOrderRequests")
        .withIndex("by_unit_attendance_time", (q) =>
          q.eq("unit", "matriz").eq("attendanceState", undefined),
        )
        .take(limit + 1);
      catalog.recebido += Math.min(
        limit,
        pending.filter((r) => !r.cancelled).length,
      );
      const orders = await ctx.db
        .query("catalogOperationalOrders")
        .withIndex("by_unit_state_time", (q) =>
          q.eq("unit", "matriz").eq("state", "aceito"),
        )
        .take(limit + 1);
      catalog.limited =
        pending.length > limit || orders.length > limit || pdvDelivery.limited;
      for (const order of orders.slice(0, limit)) {
        if (order.cancelled) continue;
        const progress = operationalProgress(order);
        const journey = await readServiceJourney(ctx, args.unit, {
          kind: "catalog",
          requestId: order.requestId,
        });
        if (journey?.stage === "completed") catalog.concluido++;
        else if (journey?.stage === "delivery") {
          if (journey.deliveryFollowUp === "returning") catalog.voltaLoja++;
          else if (journey.deliveryFollowUp === "settlement") catalog.acerto++;
          else catalog.entrega++;
        } else if (journey?.stage === "ready" || journey?.stage === "delivered")
          catalog.pronto++;
        else if (progress.workState === "preparing") catalog.emPreparo++;
        else catalog.aceito++;
      }
    }
    return { catalog, presencial, balcao, mesas };
  },
});

// A work badge counts distinct orders in this sector, never messages or items.
export const productionPending = query({
  args: { credential: v.string(), unit: v.string() },
  returns: v.object({ catalog: v.number(), presencial: v.number() }),
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (!session) throw new ConvexError("client_unauthenticated");
    if (
      !args.unit ||
      args.unit === "*" ||
      !hasOperationalRole(
        session.operator,
        ["gerente", "producao"],
        args.unit,
      ) ||
      (!session.units.includes(args.unit) && !session.units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    let catalog = 0;
    if (args.unit === "matriz") {
      const orders = await ctx.db
        .query("catalogOperationalOrders")
        .withIndex("by_unit_state_time", (q) =>
          q.eq("unit", "matriz").eq("state", "aceito"),
        )
        .collect();
      for (const order of orders) {
        if (!order.routes.some((route) => route.sector === "cozinha")) continue;
        const request = await ctx.db.get(order.requestId);
        if (
          !request ||
          request.unit !== args.unit ||
          request.acceptedOrderId !== order._id ||
          request.attendanceState !== "aceito"
        )
          throw new ConvexError("attendance_inconsistent_link");
        if (
          operationalProgress(order).sectors.some(
            (sector) =>
              sector.sector === "cozinha" && sector.state !== "complete",
          )
        )
          catalog++;
      }
    }
    const items = await ctx.db
      .query("itensPedido")
      .withIndex("by_presencial_work", (q) =>
        q
          .eq("unit", args.unit)
          .eq("presencialWorkSector", "cozinha")
          .eq("statusProducao", "em_producao"),
      )
      .collect();
    const ids = new Set<string>();
    for (const item of items) {
      if (item.statusEntidade !== "ativo") continue;
      const order = await ctx.db.get(item.pedidoId);
      if (
        order &&
        order.unit === args.unit &&
        ["balcao", "garcom"].includes(order.canalOrigem) &&
        ["consumo_local", "retirada", "mesa"].includes(
          order.modalidadeAtendimento,
        ) &&
        !["pago", "cancelado"].includes(order.status)
      )
        ids.add(order._id);
    }
    return { catalog, presencial: ids.size };
  },
});

export const managerProduction = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    return readProductionOverview(ctx, args.unit);
  },
});

export const managerProductionOrder = query({
  args: { credential: v.string(), unit: v.string(), order: productionOrderRef },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    return readProductionOrder(ctx, args.unit, args.order);
  },
});
