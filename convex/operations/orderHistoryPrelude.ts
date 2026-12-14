import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { conferenceActionNames } from "./fulfillmentContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
export type HistoryMilestone = {
  key: string;
  label: string;
  icon:
    | "received"
    | "accepted"
    | "preparing"
    | "ready"
    | "conference"
    | "basket"
    | "delivery";
  at: number | null;
  actor: string | null;
  note: string | null;
};
export type OrderHistoryPrelude = {
  initial: HistoryMilestone[];
  conference: HistoryMilestone[];
  dispatch: HistoryMilestone[];
};
const date = (value: string) => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};
/** Read only after the calling query's existing session, unit and order authorization. */
export async function readOrderHistoryPrelude(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
): Promise<OrderHistoryPrelude | null> {
  const history: OrderHistoryPrelude = {
    initial: [],
    conference: [],
    dispatch: [],
  };
  const add = (
    group: keyof OrderHistoryPrelude,
    key: string,
    label: string,
    icon: HistoryMilestone["icon"],
    at: number | null,
    actor: string | null = null,
    note: string | null = null,
  ) => history[group].push({ key, label, icon, at, actor, note });
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) return null;
    const work = row.acceptedOrderId
      ? await ctx.db.get(row.acceptedOrderId)
      : null;
    if (
      row.acceptedOrderId &&
      (!work || work.unit !== unit || work.requestId !== row._id)
    )
      return null;
    add("initial", "received", "Pedido recebido", "received", row.submittedAt);
    if (work) {
      add(
        "initial",
        "accepted",
        "Pedido aceito",
        "accepted",
        work.acceptedAt,
        work.acceptedBy.name,
      );
      const events = await ctx.db
        .query("catalogOrderRequestEvents")
        .withIndex("by_request_version", (q) => q.eq("requestId", row._id))
        .collect();
      for (const event of events) {
        if (event.unit !== unit || event.actor.kind !== "operator") continue;
        if (
          event.kind === "preparation_started" ||
          event.kind === "preparation_ready"
        )
          add(
            "initial",
            String(event._id),
            event.kind === "preparation_started" ? "Em preparo" : "Pronto",
            event.kind === "preparation_started" ? "preparing" : "ready",
            event.timestamp,
            event.actor.name,
          );
      }
      if (!history.initial.some((s) => s.icon === "preparing")) {
        const started = work.workItems
          ?.filter((i) => i.startedAt !== undefined)
          .sort((a, b) => a.startedAt! - b.startedAt!)[0];
        if (started)
          add(
            "initial",
            "preparing",
            "Em preparo",
            "preparing",
            started.startedAt!,
            started.startedBy?.name ?? null,
          );
      }
      if (
        work.preparationReadyAt !== undefined &&
        !history.initial.some((s) => s.icon === "ready")
      )
        add("initial", "ready", "Pronto", "ready", work.preparationReadyAt);
    }
  } else {
    const row = await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== unit) return null;
    add(
      "initial",
      "opened",
      "Pedido aberto",
      "received",
      date(row.dataAbertura),
      row.operadorAberturaNomeSnapshot,
    );
    const events = await ctx.db
      .query("eventosPedido")
      .withIndex("by_categoria", (q) =>
        q.eq("pedidoId", row._id).eq("categoria", "operacional"),
      )
      .collect();
    for (const event of events) {
      if (event.unit !== unit) continue;
      if (
        event.tipo === "pedido_enviado_producao" ||
        event.tipo === "pedido_pronto"
      )
        add(
          "initial",
          String(event._id),
          event.tipo === "pedido_pronto" ? "Pronto" : "Em preparo",
          event.tipo === "pedido_pronto" ? "ready" : "preparing",
          date(event.timestamp),
          event.operadorNomeSnapshot,
        );
    }
    const items = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect()
    ).filter((i) => i.unit === unit && i.statusEntidade === "ativo");
    const sent = items
      .filter((i) => i.presencialSentAt !== undefined)
      .sort((a, b) => a.presencialSentAt! - b.presencialSentAt!)[0];
    if (sent && !history.initial.some((s) => s.icon === "preparing"))
      add(
        "initial",
        "preparing",
        "Em preparo",
        "preparing",
        sent.presencialSentAt!,
      );
    if (
      ["pronto", "entregue", "pago"].includes(row.status) &&
      !history.initial.some((s) => s.icon === "ready")
    ) {
      const times = items.flatMap((i) =>
        i.presencialCompletedAt === undefined ? [] : [i.presencialCompletedAt],
      );
      add(
        "initial",
        "ready",
        "Pronto",
        "ready",
        times.length ? Math.max(...times) : null,
      );
    }
  }
  const key =
    order.kind === "catalog"
      ? `catalog:${order.requestId}`
      : `presencial:${order.pedidoId}`;
  const conference = await ctx.db
    .query("orderConferences")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key))
    .unique();
  if (conference) {
    const events = await ctx.db
      .query("orderConferenceEvents")
      .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key))
      .collect();
    for (const event of events) {
      if (event.action === "print") continue;
      const labels: Record<string, string> = {
        forwarded: "Encaminhado para conferência",
        assign: "Conferência atribuída",
        claim: "Pedido assumido",
        check: "Item conferido",
        number: "Cestinhas numeradas",
        release: "Pedido conferido e liberado",
        service: "Serviço confirmado",
      };
      add(
        "conference",
        String(event._id),
        event.action === "check" && event.note
          ? event.note
          : (labels[event.action] ??
              conferenceActionNames[event.action] ??
              event.note),
        event.action === "number" ? "basket" : "conference",
        event.fact.at,
        event.fact.actor.name,
        event.action === "check" ? null : event.note || null,
      );
    }
    if (!events.length) {
      add(
        "conference",
        "forwarded",
        "Encaminhado para conferência",
        "conference",
        conference.sender.at,
        conference.sender.actor.name,
      );
      if (conference.owner)
        add(
          "conference",
          "claimed",
          "Pedido assumido",
          "conference",
          conference.owner.at,
          conference.owner.actor.name,
        );
      if (conference.released)
        add(
          "conference",
          "released",
          "Pedido conferido e liberado",
          "conference",
          conference.released.at,
          conference.released.actor.name,
        );
    }
  }
  if (conference?.readyRegularization)
    add(
      "conference",
      "regularized-ready-415",
      "Regularizado em Prontos",
      "ready",
      conference.readyRegularization.at,
      null,
      "DEC-CATALOGO-415 · Escolha do entregador pendente. Histórico e conferência preservados.",
    );
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (dispatch) {
    add(
      "dispatch",
      "assigned",
      "Entregador designado",
      "delivery",
      dispatch.assigned.at,
      dispatch.assigned.actor.name,
      dispatch.assignedName,
    );
    const confirmations = await ctx.db
      .query("orderDispatchConfirmations")
      .withIndex("by_dispatch_fingerprint", (q) =>
        q.eq("dispatchId", dispatch._id),
      )
      .collect();
    for (const confirmation of confirmations) {
      if (confirmation.unit !== unit) continue;
      if (confirmation.checked)
        add(
          "dispatch",
          `${confirmation._id}:checked`,
          "Conferido pelo entregador",
          "conference",
          confirmation.checked.at,
          confirmation.checked.actor.name,
        );
      if (confirmation.outcome === "refused" && confirmation.refused)
        add(
          "dispatch",
          `${confirmation._id}:refused`,
          "Não recebido pelo entregador",
          "conference",
          confirmation.refused.at,
          confirmation.refused.actor.name,
        );
      if (!confirmation.outcome || confirmation.outcome === "received")
        add(
          "dispatch",
          String(confirmation._id),
          "Recebido pelo entregador",
          "conference",
          confirmation.fact.at,
          confirmation.fact.actor.name,
        );
    }
    if (dispatch.departed)
      add(
        "dispatch",
        "departed",
        "Saída para entrega",
        "delivery",
        dispatch.departed.at,
        dispatch.departed.actor.name,
      );
    if (dispatch.delivered)
      add(
        "dispatch",
        "delivered",
        "Entrega ao cliente",
        "delivery",
        dispatch.delivered.at,
        dispatch.delivered.actor.name,
      );
    if (dispatch.storeReturn)
      add(
        "dispatch",
        "store_return",
        "Volta à loja",
        "delivery",
        dispatch.storeReturn.at,
        dispatch.storeReturn.actor.name,
      );
  }
  const paperEvents = await ctx.db
    .query("orderPaperPreparationEvents")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .order("desc")
    .take(200);
  for (const entry of paperEvents)
    add(
      "conference",
      String(entry._id),
      entry.action === "producer"
        ? "Preparador definido"
        : entry.action === "delegate"
          ? "Separação atribuída"
          : entry.action === "claim"
            ? "Recebimento assumido"
            : entry.action === "send"
              ? "Preparo conferido"
              : entry.action === "release"
                ? "Pedido liberado"
                : "Item conferido",
      "conference",
      entry.fact.at,
      entry.fact.actor.name,
      entry.note,
    );
  const rank = (key: string) =>
    key === "received" || key === "opened" ? 0 : key === "accepted" ? 1 : 2;
  history.initial.sort(
    (a, b) =>
      rank(a.key) - rank(b.key) ||
      (a.at ?? Number.MAX_SAFE_INTEGER) - (b.at ?? Number.MAX_SAFE_INTEGER),
  );
  for (const group of [history.conference, history.dispatch])
    group.sort(
      (a, b) =>
        (a.at ?? Number.MAX_SAFE_INTEGER) - (b.at ?? Number.MAX_SAFE_INTEGER),
    );
  return history;
}
