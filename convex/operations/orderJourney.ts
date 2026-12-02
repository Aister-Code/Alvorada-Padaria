import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { currentReceipt } from "../catalog/requests";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { estimateForOrder, estimateSettings } from "./deliveryEstimates";
import { deliveryPeriod, storeDay } from "./deliveryFilterContracts";
import {
  preparationEstimate,
  storeMinute,
  withinPeriod,
} from "./deliveryEstimatesModel";
import { latestDeliveryPix } from "./deliveryPixContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { netReceived } from "./financeContracts";
import { financialCompletion, financialRecord } from "./financeHelpers";
import { canReadOperationalOrder } from "./orderCardHelpers";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { compareTurnChecklists } from "./orderJourneyContracts";
import type {
  JourneyFact,
  JourneyKey,
  JourneyStep,
  OrderJourneyData,
  TurnChecklistEntry,
  TurnChecklistsData,
} from "./orderJourneyContracts";

const scope = {
  credential: v.string(),
  unit: v.string(),
  order: basketOrder,
  view: v.optional(v.literal("pdv")),
};
type Scope = {
  credential: string;
  unit: string;
  order: BasketOrder;
  view?: "pdv";
};
type Ctx = QueryCtx | MutationCtx;
const occurrencePrefix = "journey_issue:";
const time = (raw: string | number | undefined | null) => {
  const at = typeof raw === "string" ? Date.parse(raw) : raw;
  return at && Number.isFinite(at) && at > 0 ? at : null;
};
const fact = (
  label: string,
  at: number | null,
  actor?: string | null,
): JourneyFact => ({ label, at, actor: actor ?? null });
function openedByQr(payload?: string) {
  if (!payload) return false;
  try {
    return JSON.parse(payload)?.source === "QR";
  } catch {
    return false;
  }
}
const titles: Record<JourneyKey, [string, string, string]> = {
  entry: [
    "Entrada",
    "Verifique origem, endereço e forma de cobrança.",
    "Dados de entrada revisados",
  ],
  round: [
    "Rodada",
    "Confira a mesa e os itens lançados na rodada.",
    "Rodada e itens revisados",
  ],
  sale: [
    "Venda",
    "Confira os itens, as observações e os valores.",
    "Itens e valores revisados",
  ],
  preparation: [
    "Preparo",
    "Prepare os itens e registre a saída da cozinha.",
    "Itens e observações revisados",
  ],
  conference: [
    "Conferência",
    "Confira os itens, as quantidades e a embalagem.",
    "Expedição revisada",
  ],
  departure: [
    "Antes de sair",
    "Confira retirada, maquineta e troco quando aplicáveis.",
    "Condições da saída revisadas",
  ],
  delivery: [
    "Entrega",
    "Acompanhe o deslocamento e confirme a entrega.",
    "Dados da entrega revisados",
  ],
  settlement: [
    "Acerto",
    "Confira retorno, recebimentos e equipamentos.",
    "Retorno e valores revisados",
  ],
  service: [
    "Servido",
    "Confira a mesa e registre os itens efetivamente servidos.",
    "Mesa e consumo revisados",
  ],
  pickup: [
    "Retirada",
    "Confira o pedido e identifique a retirada.",
    "Separação e retirada revisadas",
  ],
  payment: [
    "Pagamento",
    "Confira a conta e registre o recebimento autorizado.",
    "Valores e forma de pagamento revisados",
  ],
};
const origins: Record<string, string> = {
  balcao: "Balcão",
  whatsapp: "WhatsApp",
  aplicativo: "Aplicativo",
  telefone: "Telefone",
  ifood: "iFood",
  totem: "Totem",
  garcom: "Garçom",
  catalogo: "Cardápio",
  pdv: "PDV",
};

async function readJourney(
  ctx: Ctx,
  args: Scope,
  canReview: boolean,
  withEstimate: boolean,
  withOccurrences = withEstimate,
): Promise<OrderJourneyData> {
  const { unit, order } = args;
  const orderKey = dispatchKey(order);
  const [
    request,
    native,
    history,
    dispatch,
    finance,
    limits,
    reviews,
    occurrences,
  ] = await Promise.all([
    order.kind === "catalog" ? ctx.db.get(order.requestId) : null,
    order.kind === "presencial" ? ctx.db.get(order.pedidoId) : null,
    readOrderHistoryPrelude(ctx, unit, order),
    dispatchForOrder(ctx, unit, order),
    financialRecord(ctx, unit, order),
    ctx.db
      .query("dineInSettings")
      .withIndex("by_unit", (q) => q.eq("unit", unit))
      .unique(),
    ctx.db
      .query("orderJourneyReviews")
      .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", orderKey))
      .collect(),
    withOccurrences
      ? ctx.db
          .query("dineInEvents")
          .withIndex("by_order", (q) =>
            q.eq("unit", unit).eq("orderKey", orderKey),
          )
          .filter((q) =>
            q.and(
              q.gte(q.field("action"), occurrencePrefix),
              q.lt(q.field("action"), `${occurrencePrefix}\uffff`),
            ),
          )
          .order("desc")
          .take(50)
      : [],
  ]);
  if ((!request && !native) || !history)
    throw new ConvexError("client_forbidden");
  const table = native?.modalidadeAtendimento === "mesa";
  const [
    work,
    online,
    pix,
    conference,
    lines,
    servedEvents,
    confirmedSale,
    tab,
    creation,
  ] = await Promise.all([
    request?.acceptedOrderId ? ctx.db.get(request.acceptedOrderId) : null,
    request?.onlinePaymentId ? ctx.db.get(request.onlinePaymentId) : null,
    latestDeliveryPix(ctx, unit, order),
    ctx.db
      .query("orderConferences")
      .withIndex("by_order", (q) =>
        q
          .eq("unit", unit)
          .eq(
            "orderKey",
            order.kind === "presencial"
              ? `presencial:${order.pedidoId}`
              : orderKey,
          ),
      )
      .unique(),
    native
      ? ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", native._id))
          .collect()
      : [],
    native
      ? ctx.db
          .query("eventosPedido")
          .withIndex("by_pedido_tipo", (q) =>
            q.eq("pedidoId", native._id).eq("tipo", "itens_servidos"),
          )
          .order("desc")
          .take(50)
      : [],
    native
      ? ctx.db
          .query("saleConfirmations")
          .withIndex("by_order", (q) =>
            q.eq("unit", unit).eq("pedidoId", native._id),
          )
          .unique()
      : null,
    table && native
      ? ctx.db
          .query("presencialComandas")
          .withIndex("by_order", (q) => q.eq("pedidoId", native._id))
          .unique()
      : null,
    native
      ? ctx.db
          .query("eventosPedido")
          .withIndex("by_pedido_tipo", (q) =>
            q.eq("pedidoId", native._id).eq("tipo", "pedido_criado"),
          )
          .first()
      : null,
  ]);
  const activeLines = lines.filter(
    (row) => row.unit === unit && row.statusEntidade === "ativo",
  );
  const currentTab = tab?.unit === unit ? tab : null;
  const rounds = currentTab
    ? (
        await ctx.db
          .query("presencialRounds")
          .withIndex("by_comanda", (q) => q.eq("comandaId", currentTab._id))
          .collect()
      ).filter((row) => row.unit === unit)
    : [];
  const draft = rounds.find((row) => row.number === currentTab?.currentRound);
  const draftLines = draft
    ? activeLines.filter(
        (row) => row.presencialRoundId === draft._id && !row.presencialSentAt,
      )
    : [];
  const pendingRound = currentTab?.state === "aberta" && draftLines.length > 0;
  const registeredRound = rounds
    .filter((row) => row.registeredAt !== undefined)
    .at(-1);
  const roundOperator = registeredRound?.registeredBy
    ? await ctx.db.get(registeredRound.registeredBy)
    : null;
  const receipt = request ? currentReceipt(request) : null;
  const shipping =
    (receipt?.delivery.fulfillment ?? native?.modalidadeAtendimento) ===
    "delivery";
  const [deliverySettings, deliveryRules] =
    withEstimate && shipping
      ? await Promise.all([
          withOccurrences ? estimateForOrder(ctx, unit, order) : null,
          estimateSettings(ctx, unit),
        ])
      : [null, null];
  const channel = shipping
    ? "delivery"
    : table
      ? "tables"
      : native && (args.view === "pdv" || native.canalOrigem === "pdv")
        ? "pdv"
        : "counter";
  const entryAt = time(request?.submittedAt ?? native?.dataAbertura);
  const deliveryPeriod =
    entryAt && deliveryRules
      ? deliveryRules.periods.find((row) =>
          withinPeriod(storeMinute(entryAt), row),
        )
      : undefined;
  const productIds =
    deliveryPeriod && deliveryRules?.rules
      ? [
          ...new Set(
            receipt?.bag.items.flatMap(
              (item) =>
                item.pizza?.flavors.map((flavor) => flavor.id) ?? [
                  item.productId,
                ],
            ) ?? activeLines.map((row) => row.produtoId),
          ),
        ]
      : [];
  const products = await Promise.all(productIds.map((id) => ctx.db.get(id)));
  const deliveryPreparation = deliveryPeriod
    ? preparationEstimate(
        deliveryRules?.rules,
        products.map((product, i) => ({
          productId: productIds[i],
          categoryId: product?.categoryId,
        })),
        deliveryPeriod.preparationMinutes,
      )
    : null;
  const prepared = history.initial.filter((row) => row.icon === "ready").at(-1);
  const preparing = history.initial
    .filter((row) => row.icon === "preparing")
    .at(-1);
  const accepted = history.initial.find((row) => row.icon === "accepted");
  const preparedAt = time(prepared?.at);
  const preparingAt = time(preparing?.at);
  const acceptedAt = time(accepted?.at ?? preparingAt);
  const approved = request
    ? Boolean(work)
    : Boolean(
        preparingAt ||
        confirmedSale ||
        (native && !["aberto", "reaberto"].includes(native.status)),
      );
  const ready = request
    ? work?.preparationReadyAt !== undefined
    : ["pronto", "entregue", "pago"].includes(native?.status ?? "");
  const servedEvent = servedEvents.find((row) => row.unit === unit);
  const serviceAt = time(
    conference?.service?.at ??
      (native?.status === "entregue" || native?.status === "pago"
        ? servedEvent?.timestamp
        : null),
  );
  const served = Boolean(
    conference?.service || finance?.served || native?.status === "entregue",
  );
  const paidAt = time(
    finance?.finalized?.at ??
      finance?.prepaidClosed?.at ??
      confirmedSale?.at ??
      native?.dataFechamento,
  );
  const receiptFact = finance?.receipt?.fact;
  const cancelled = Boolean(
    request?.cancelled ||
    native?.adjustmentCancelled ||
    native?.status === "cancelado" ||
    currentTab?.state === "cancelada",
  );
  const finalized = finance
    ? await financialCompletion(ctx, unit, order, finance)
    : Boolean(
        !shipping &&
        (currentTab
          ? currentTab.released
          : native?.status === "pago" || confirmedSale),
      );
  const endAt = cancelled
    ? time(
        request?.cancelled?.at ??
          native?.adjustmentCancelled?.at ??
          native?.dataCancelamento,
      )
    : finalized
      ? (time(finance?.finalized?.at ?? currentTab?.released?.at) ??
        time(shipping ? dispatch?.storeReturn?.at : paidAt))
      : null;
  const onlineCents =
    online?.state === "paid" && online.requestId === request?._id
      ? online.amountCents
      : pix?.state === "paid"
        ? pix.amountCents
        : 0;
  const total =
    receipt?.totalCents ?? Math.round((native?.totalLiquido ?? 0) * 100);
  const received =
    finance?.receipt || finance?.supplements?.length
      ? netReceived(finance)
      : onlineCents;
  const financial =
    onlineCents > 0 && onlineCents >= total && received >= total
      ? "Pago online"
      : finalized || (total > 0 && received >= total)
        ? "Pago"
        : "A receber";
  const releasedAt = time(conference?.released?.at);
  const departedAt = time(dispatch?.departed?.at);
  const deliveredAt = time(dispatch?.delivered?.at);
  const assignedAt = time(dispatch?.assigned?.at);
  const selected: JourneyKey = shipping
    ? !approved
      ? "entry"
      : !ready && !dispatch?.departed
        ? "preparation"
        : !conference?.released && !dispatch?.departed && !dispatch
          ? "conference"
          : !dispatch?.departed
            ? "departure"
            : !dispatch.delivered
              ? "delivery"
              : "settlement"
    : pendingRound || !approved
      ? table
        ? "round"
        : "sale"
      : !ready && !served
        ? "preparation"
        : !served
          ? table
            ? "service"
            : "pickup"
          : "payment";
  const counterFlow = !shipping && !table;
  const counterWork =
    !finalized && (selected === "sale" || selected === "preparation")
      ? "preparation"
      : "pickup";
  const keys: JourneyKey[] = shipping
    ? [
        "entry",
        "preparation",
        "conference",
        "departure",
        "delivery",
        "settlement",
      ]
    : table
      ? ["round", "preparation", "service", "payment"]
      : ["sale", counterWork, "payment"];
  const current = finalized ? keys.length : keys.indexOf(selected);
  const pending: Partial<Record<JourneyKey, string[]>> = {
    entry: ["Aceite do pedido"],
    round: ["Registro da rodada"],
    sale: ["Confirmação da venda"],
    preparation: ["Conclusão do preparo"],
    conference: ["Liberação da conferência"],
    departure: ["Registro da saída"],
    delivery: ["Confirmação de entrega"],
    settlement: [
      ...(!dispatch?.storeReturn ? ["Retorno à loja"] : []),
      ...(!finance?.checked && !finance?.prepaidClosed
        ? ["Conferência do acerto"]
        : []),
    ],
    service: ["Registro dos itens servidos"],
    pickup: ["Confirmação da retirada"],
    payment: ["Registro do fechamento"],
  };
  const stages: Record<
    JourneyKey,
    [number | null, number | null, string | null, JourneyFact[]]
  > = {
    entry: [
      entryAt,
      acceptedAt,
      accepted?.actor ??
        history.initial.find((row) => row.icon === "received")?.actor ??
        null,
      history.initial.filter(
        (row) => row.icon === "received" || row.icon === "accepted",
      ),
    ],
    round: [
      pendingRound ? time(draftLines[0]?.dataAdicionado) : entryAt,
      time(registeredRound?.registeredAt) ?? acceptedAt,
      roundOperator?.name ?? history.initial[0]?.actor ?? null,
      [
        ...history.initial.filter((row) => row.icon === "received"),
        ...(registeredRound?.registeredAt
          ? [
              fact(
                `Rodada ${registeredRound.number} registrada`,
                registeredRound.registeredAt,
                roundOperator?.name,
              ),
            ]
          : []),
      ],
    ],
    sale: [
      entryAt,
      acceptedAt,
      history.initial[0]?.actor ?? null,
      history.initial.filter((row) => row.icon === "received"),
    ],
    preparation: [
      preparingAt ?? acceptedAt,
      preparedAt,
      prepared?.actor ?? preparing?.actor ?? null,
      history.initial.filter(
        (row) => row.icon === "preparing" || row.icon === "ready",
      ),
    ],
    conference: [
      time(conference?.sender.at) ?? preparedAt,
      releasedAt,
      conference?.released?.actor.name ?? conference?.owner?.actor.name ?? null,
      history.conference,
    ],
    departure: [
      assignedAt ?? releasedAt,
      departedAt,
      dispatch?.departed?.actor.name ?? dispatch?.assignedName ?? null,
      history.dispatch.filter(
        (row) => row.key !== "delivered" && row.key !== "store_return",
      ),
    ],
    delivery: [
      departedAt,
      deliveredAt,
      dispatch?.delivered?.actor.name ?? dispatch?.assignedName ?? null,
      history.dispatch.filter(
        (row) => row.key === "departed" || row.key === "delivered",
      ),
    ],
    settlement: [
      deliveredAt,
      finalized ? endAt : null,
      finance?.finalized?.actor.name ??
        finance?.checked?.fact.actor.name ??
        null,
      [
        ...history.dispatch.filter((row) => row.key === "store_return"),
        ...(receiptFact
          ? [
              fact(
                "Recebimento registrado",
                time(receiptFact.at),
                receiptFact.actor.name,
              ),
            ]
          : []),
        ...(finance?.checked
          ? [
              fact(
                "Acerto conferido",
                time(finance.checked.fact.at),
                finance.checked.fact.actor.name,
              ),
            ]
          : []),
      ],
    ],
    service: [
      preparedAt,
      serviceAt ?? time(finance?.served?.at),
      conference?.service?.actor.name ??
        servedEvent?.operadorNomeSnapshot ??
        null,
      serviceAt
        ? [
            fact(
              "Serviço registrado",
              serviceAt,
              conference?.service?.actor.name ??
                servedEvent?.operadorNomeSnapshot,
            ),
          ]
        : [],
    ],
    pickup: [
      preparedAt,
      serviceAt ?? time(finance?.served?.at),
      native?.operadorEntregaNomeSnapshot ??
        conference?.service?.actor.name ??
        null,
      serviceAt
        ? [
            fact(
              "Retirada registrada",
              serviceAt,
              native?.operadorEntregaNomeSnapshot,
            ),
          ]
        : [],
    ],
    payment: [
      serviceAt ?? (served ? time(finance?.served?.at) : null),
      finalized ? paidAt : null,
      finance?.finalized?.actor.name ??
        native?.operadorFechamentoNomeSnapshot ??
        null,
      receiptFact
        ? [
            fact(
              "Recebimento registrado",
              time(receiptFact.at),
              receiptFact.actor.name,
            ),
          ]
        : paidAt
          ? [
              fact(
                "Pagamento registrado",
                paidAt,
                finance?.finalized?.actor.name ??
                  native?.operadorFechamentoNomeSnapshot,
              ),
            ]
          : [],
    ],
  };
  const deadlines = limits?.limits;
  const steps: JourneyStep[] = keys.map((key, index) => {
    const combined = counterFlow && key === counterWork;
    const [phaseAt, recordedEnd, actor, facts] = stages[key];
    const startAt = combined ? (stages.preparation[0] ?? phaseAt) : phaseAt;
    const end = index < current ? recordedEnd : null;
    const [, phaseRule, reviewLabel] = titles[key];
    const rule = combined
      ? "Prepare e confira os itens antes de registrar a retirada."
      : phaseRule;
    const minutes = ["entry", "round", "sale"].includes(key)
      ? (deliveryPeriod?.confirmationMinutes ?? deadlines?.confirmationMinutes)
      : key === "preparation"
        ? (deliveryPreparation ?? deadlines?.preparationMinutes)
        : key === "conference"
          ? deliveryPeriod?.conferenceMinutes
          : ["delivery", "service", "pickup"].includes(key)
            ? (deliveryPeriod?.travelMaxMinutes ?? deadlines?.deliveryMinutes)
            : null;
    const review = reviews.find(
      (row) => row.step === key && row.cycle === (startAt ?? 0),
    );
    const preparationReview =
      combined && key === "pickup"
        ? reviews.find(
            (row) => row.step === "preparation" && row.cycle === (startAt ?? 0),
          )
        : undefined;
    const recordedFacts =
      combined && key === "pickup"
        ? [...stages.preparation[3], ...facts]
        : facts;
    return {
      key,
      title:
        key === "payment" && table
          ? "Fechamento"
          : combined
            ? channel === "counter"
              ? "Preparo e retirada"
              : key === "pickup"
                ? "Retirada"
                : "Preparo e retirada"
            : titles[key][0],
      state:
        index < current ? "done" : index === current ? "current" : "future",
      startAt,
      endAt: end,
      dueAt: startAt && minutes != null ? startAt + minutes * 60_000 : null,
      targetMinutes: minutes ?? null,
      actor,
      rule,
      facts: [
        ...recordedFacts.map((row) => fact(row.label, time(row.at), row.actor)),
        ...(preparationReview?.checked
          ? [
              fact(
                "Revisão do preparo registrada",
                preparationReview.fact.at,
                preparationReview.fact.actor.name,
              ),
            ]
          : []),
      ],
      pending: index === current && !cancelled ? (pending[key] ?? []) : [],
      occurrences: occurrences
        .filter((row) => {
          const phase = row.action.split(":")[1];
          return (
            phase === key ||
            (combined && key === "pickup" && phase === "preparation")
          );
        })
        .map((row) => fact(row.summary, row.at, row.fact?.actor.name)),
      review: {
        label: reviewLabel,
        checked: review?.checked ?? false,
        version: review?.version ?? 0,
        at: review?.fact.at ?? null,
        actor: review?.fact.actor.name ?? null,
      },
    };
  });
  return {
    channel,
    origin: request
      ? "Cardápio"
      : creation?.unit === unit && openedByQr(creation.payload)
        ? "QR Code"
        : (origins[native?.canalOrigem ?? ""] ?? "Origem não registrada"),
    number: receipt?.protocol ?? native?.numero ?? "",
    customer:
      request?.contact.name ??
      native?.clienteNomeSnapshot ??
      "Consumidor final",
    table: native?.mesaNumeroSnapshot ?? null,
    financial,
    state: cancelled ? "cancelled" : finalized ? "completed" : "active",
    entryAt,
    endAt,
    now: Date.now(),
    canReview: canReview && !cancelled && !finalized,
    estimate: shipping && !cancelled ? deliverySettings : null,
    itemNames:
      receipt?.bag.items.map((row) => row.name) ??
      activeLines.map((row) => row.nomeProdutoSnapshot),
    steps,
  };
}

export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    if (!(await canReadOperationalOrder(ctx, args)))
      throw new ConvexError("client_forbidden");
    const session = await resolveOperatorSession(ctx, args.credential);
    return readJourney(
      ctx,
      args,
      Boolean(
        session &&
        !session.session.delegation &&
        isManagerRole(session.operator.role),
      ),
      true,
    );
  },
});

export const turnPending = query({
  args: { credential: v.string(), unit: v.string(), refreshMinute: v.number(), retry: v.optional(v.number()),
    before: v.optional(v.object({ at: v.number(), seen: v.array(v.string()) })) },
  handler: async (ctx, { credential, unit, before }): Promise<TurnChecklistsData> => {
    const session = await resolveOperatorSession(ctx, credential);
    if (!session || !unit || unit === "*" || (!session.units.includes(unit) && !session.units.includes("*")))
      throw new ConvexError("client_forbidden");
    const now = Date.now();
    const day = storeDay(now);
    const period = deliveryPeriod({ from: day, through: day })!;
    const shift = await ctx.db.query("cashShifts").withIndex("by_status", q => q.eq("unit", unit).eq("status", "open")).order("desc").first();
    const start = Math.min(period.start, shift?.opened.at ?? period.start);
    if (before && (!Number.isSafeInteger(before.at) || before.at > now || before.seen.length > 512))
      throw new ConvexError("invalid_turn_cursor");
    if (before && before.at < start) return { rows: [], limited: false, now };
    const limit = 80;
    const from = new Date(start).toISOString();
    const through = before?.at ?? now;
    const throughISO = new Date(through).toISOString();
    const seen = before?.seen ?? [];
    const [catalog, native] = await Promise.all([
      unit === "matriz" ? ctx.db.query("catalogOrderRequests").withIndex("by_unit_activity", q =>
        q.eq("unit", unit).gte("submittedAt", start).lte("submittedAt", through))
        .filter(q => q.and(q.eq(q.field("cancelled"), undefined), ...seen.map(id => q.neq(q.field("_id"), id))))
        .order("desc").take(limit + 1) : [],
      ctx.db.query("pedidos").withIndex("by_unit_data", q =>
        q.eq("unit", unit).gte("dataAbertura", from).lte("dataAbertura", throughISO))
        .filter(q => q.and(q.eq(q.field("statusEntidade"), "ativo"), q.eq(q.field("encomenda"), undefined),
          q.eq(q.field("adjustmentCancelled"), undefined), q.neq(q.field("status"), "cancelado"),
          q.or(q.neq(q.field("status"), "pago"), q.eq(q.field("modalidadeAtendimento"), "delivery")),
          ...seen.map(id => q.neq(q.field("_id"), id))))
        .order("desc").take(limit + 1),
    ]);
    const candidates: { order: BasketOrder; view?: "pdv"; at: number }[] = [
      ...catalog.map(row => ({ order: { kind: "catalog" as const, requestId: row._id }, at: row.submittedAt })),
      ...native.map(row => ({ order: { kind: "presencial" as const, pedidoId: row._id }, at: Date.parse(row.dataAbertura),
        ...(row.canalOrigem === "pdv" && !["delivery", "mesa"].includes(row.modalidadeAtendimento) ? { view: "pdv" as const } : {}) })),
    ];
    candidates.sort((a, b) => b.at - a.at);
    const manager = isManagerRole(session.operator.role);
    const canReview = manager && !session.session.delegation;
    const rows: TurnChecklistEntry[] = [];
    const bounded = candidates.slice(0, limit);
    for (let offset = 0; offset < bounded.length; offset += 10) {
      const batch = await Promise.all(bounded.slice(offset, offset + 10).map(async ({ order, view }) => {
        const args = { credential, unit, order, ...(view && { view }) };
        if (!manager && !(await canReadOperationalOrder(ctx, args))) return null;
        const data = await readJourney(ctx, args, canReview, true, false);
        const step = data.steps.find(item => item.state === "current");
        if (data.state !== "active" || !step || (!step.pending.length && !(data.canReview && !step.review.checked))) return null;
        const { channel, number, customer, table, entryAt } = data;
        const { key, title, startAt, dueAt, pending, review } = step;
        return { order, ...(view && { view }), channel, number, customer, table, entryAt, canReview: data.canReview,
          step: { key, title, startAt, dueAt, pending, review } };
      }));
      rows.push(...batch.filter(row => row !== null));
    }
    rows.sort(compareTurnChecklists);
    const boundary = bounded.at(-1)?.at;
    const limited = candidates.length > limit;
    const next = limited && boundary !== undefined ? {
      at: boundary,
      seen: [...(boundary === before?.at ? seen : []), ...bounded.filter(row => row.at === boundary)
        .map(({ order }) => order.kind === "catalog" ? order.requestId : order.pedidoId)],
    } : null;
    return { rows, limited, ...(next && { next }), now };
  },
});

export const review = mutation({
  args: {
    ...scope,
    step: v.string(),
    cycle: v.number(),
    expectedVersion: v.number(),
    checked: v.boolean(),
  },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (
      !session ||
      session.session.delegation ||
      !isManagerRole(session.operator.role)
    )
      throw new ConvexError("client_forbidden");
    if (!(await canReadOperationalOrder(ctx, args)))
      throw new ConvexError("client_forbidden");
    const data = await readJourney(ctx, args, true, false);
    const active = data.steps.find((row) => row.state === "current");
    if (
      !data.canReview ||
      active?.key !== args.step ||
      (active.startAt ?? 0) !== args.cycle
    )
      throw new ConvexError(
        "A etapa do pedido mudou. Confira a jornada atual.",
      );
    if (active.review.version !== args.expectedVersion)
      throw new ConvexError("A conferência mudou. Confira a marcação atual.");
    if (active.review.checked === args.checked) return;
    const orderKey = dispatchKey(args.order);
    const row = await ctx.db
      .query("orderJourneyReviews")
      .withIndex("by_step", (q) =>
        q
          .eq("unit", args.unit)
          .eq("orderKey", orderKey)
          .eq("step", args.step)
          .eq("cycle", args.cycle),
      )
      .unique();
    const change = {
      checked: args.checked,
      version: args.expectedVersion + 1,
      fact: {
        at: Date.now(),
        actor: {
          operatorId: session.operator._id,
          name: session.operator.name,
          role: session.operator.role,
        },
      },
    };
    if (row) await ctx.db.patch(row._id, change);
    else
      await ctx.db.insert("orderJourneyReviews", {
        unit: args.unit,
        orderKey,
        step: args.step,
        cycle: args.cycle,
        ...change,
      });
    await ctx.db.insert("dineInEvents", {
      unit: args.unit,
      orderKey,
      at: change.fact.at,
      action: "journey_review",
      summary: `${active.title} · ${args.checked ? "Conferência gerencial registrada" : "Conferência gerencial desmarcada"}`,
      fact: change.fact,
    });
  },
});

export const report = mutation({
  args: {
    ...scope,
    step: v.string(),
    cycle: v.number(),
    reason: v.string(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (
      !session ||
      session.session.delegation ||
      !isManagerRole(session.operator.role) ||
      !(await canReadOperationalOrder(ctx, args))
    )
      throw new ConvexError("client_forbidden");
    const reason = args.reason.trim();
    if (
      reason.length < 3 ||
      reason.length > 180 ||
      !/^[0-9a-f]{64}$/.test(args.operationId)
    )
      throw new ConvexError("Informe uma ocorrência de 3 a 180 caracteres.");
    const orderKey = dispatchKey(args.order);
    const action = `${occurrencePrefix}${args.step}:${args.operationId}`;
    const prior = await ctx.db
      .query("dineInEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", orderKey),
      )
      .filter((q) => q.eq(q.field("action"), action))
      .first();
    if (prior) {
      if (
        prior.summary !== reason ||
        prior.fact?.actor.operatorId !== session.operator._id
      )
        throw new ConvexError("A ocorrência mudou. Confira a jornada atual.");
      return;
    }
    const data = await readJourney(ctx, args, true, false);
    if (data.channel === "delivery") throw new ConvexError("client_forbidden");
    const active = data.steps.find((row) => row.state === "current");
    if (
      !data.canReview ||
      active?.key !== args.step ||
      (active.startAt ?? 0) !== args.cycle
    )
      throw new ConvexError(
        "A etapa do pedido mudou. Confira a jornada atual.",
      );
    const at = Date.now();
    await ctx.db.insert("dineInEvents", {
      unit: args.unit,
      orderKey,
      at,
      action,
      summary: reason,
      fact: {
        at,
        actor: {
          operatorId: session.operator._id,
          name: session.operator.name,
          role: session.operator.role,
        },
      },
    });
  },
});
