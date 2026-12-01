import {
  formatSaleQuantity,
  formatItemCount,
  type SaleUnit,
} from "../catalog/saleQuantity";
import { ConvexError } from "convex/values";
import { readServiceSummary } from "./dineInModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import {
  assignedStations,
  canWork,
  stationForItem,
} from "../production/stations";
import { currentReceipt } from "../catalog/requests";
import { creditInstallments } from "../clients/creditModel";
import type { BagResolvedItem } from "../catalog/bagContracts";
import type { BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { readServiceJourney } from "./serviceJourney";
import { deliveryFollowUpStage } from "./financeHelpers";
import { paperRecord, paperSubmitted } from "./paperPreparationModel";
import { conferenceForOrder, conferenceSource } from "./fulfillment";
import { confirmedConference } from "./fulfillmentContracts";
import { presencialSection } from "../venda/presencialClassification";
import type { OrderCardPayment, OrderCardSummary } from "./orderCardContracts";
import { receivedParts, paymentSetMethod } from "./paymentPlan";
import { netReceived } from "./financeContracts";
import { readOrderCharges } from "./orderDeliveryFees";
import { buildDeliveryPayment, deliveryPreference } from "./orderDeliveryModel";
import { rankNameMatch } from "../textSearch";
import {
  matchOrderProducts,
  readOrderSearchProducts,
} from "./orderProductSearch";

type Ctx = QueryCtx | MutationCtx;
function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ");
}
export function normalizeOrderSearch(value?: string) {
  const trimmed = (value ?? "").trim();
  if (trimmed.length > 100) throw new ConvexError("tracking_invalid_search");
  return normalizeText(trimmed);
}
export function matchesOrderContact(
  search: string | undefined,
  name: string,
  phone?: string | null,
  protocol?: string,
) {
  return orderContactMatchRank(search, name, phone, protocol) !== null;
}

/** Names tolerate spelling errors; identifiers retain their original exact rules. */
export function orderContactMatchRank(
  search: string | undefined,
  name: string,
  phone?: string | null,
  protocol?: string,
): number | null {
  return matchOrderContact(search, name, phone, protocol)?.rank ?? null;
}

export function matchOrderContact(
  search: string | undefined,
  name: string,
  phone?: string | null,
  protocol?: string,
  includeProtocolPrefix = false,
): { rank: number; field?: "name" | "phone" | "protocol" | "protocolPrefix" } | null {
  const term = normalizeOrderSearch(search);
  if (!term) return { rank: 0 };
  const normalizedName = normalizeText(name);
  if (normalizedName.includes(term))
    return { rank: normalizedName.startsWith(term) ? 0 : 1, field: "name" };
  const nameRank = /[a-z]/.test(term) ? rankNameMatch(name, term) : null;
  if (nameRank !== null) return { rank: nameRank, field: "name" };
  if (protocol && /^#?\d+$/.test(term)) {
    const number = term.replace(/^#/, "");
    const displayed = protocol.replace(/\D/g, "");
    if (Number(number) === Number(displayed))
      return { rank: 0, field: "protocol" };
    if (includeProtocolPrefix && displayed.startsWith(number))
      return { rank: 1, field: "protocolPrefix" };
  }
  if (!/^[\d\s()+.-]+$/.test(term)) return null;
  const rawDigits = term.replace(/\D/g, "");
  const digits = /^55\d{10,11}$/.test(rawDigits)
    ? rawDigits.slice(2)
    : rawDigits;
  return digits.length > 0 && (phone ?? "").replace(/\D/g, "").includes(digits)
    ? { rank: 0, field: "phone" }
    : null;
}
export const cardOrderKey = (order: BasketOrder) =>
  order.kind === "catalog"
    ? `catalog:${order.requestId}`
    : `presencial:${order.pedidoId}`;

async function baseCustomerSource(ctx: Ctx, unit: string, order: BasketOrder) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) return null;
    const receipt = currentReceipt(row);
    const work = row.acceptedOrderId
      ? await ctx.db.get(row.acceptedOrderId)
      : null;
    const accepted =
      work?.unit === unit && work.requestId === row._id
        ? work.acceptedBy
        : null;
    const operator = accepted ? await ctx.db.get(accepted.operatorId) : null;
    return {
      catalogOrigin: true,
      ...(accepted?.name.trim()
        ? {
            attendant: {
              name: accepted.name.trim(),
              ...(operator?.operatorId.trim()
                ? { id: operator.operatorId.trim() }
                : {}),
            },
          }
        : {}),
      name: receipt.contact.name,
      phone: receipt.contact.phone,
      protocol: receipt.protocol,
      submittedAt: row.submittedAt,
      totalCents: receipt.totalCents,
      payment: receipt.payment,
      delivery: receipt.delivery.fulfillment === "delivery",
      cancelled: Boolean(row.cancelled),
      deliveryAddress:
        receipt.delivery.fulfillment === "delivery"
          ? receipt.delivery.destination
          : null,
      productionForwarded: Boolean(
        row.attendanceState === "aceito" &&
        row.acceptedOrderId &&
        !row.cancelled,
      ),
    };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) return null;
  const submittedAt = Date.parse(row.dataAbertura);
  const operator = await ctx.db.get(row.operadorAberturaId);
  const registeredChange =
    typeof row.troco === "number" && Number.isFinite(row.troco)
      ? Math.round(row.troco * 100)
      : null;
  const payment: OrderCardPayment | undefined = row.formaPagamento?.trim()
    ? {
        method: row.formaPagamento,
        cashChange: null,
        cashTenderCents: null,
        changeCents:
          registeredChange !== null &&
          Number.isSafeInteger(registeredChange) &&
          registeredChange >= 0
            ? registeredChange
            : null,
      }
    : undefined;
  return {
    ...(row.operadorAberturaNomeSnapshot.trim()
      ? {
          attendant: {
            name: row.operadorAberturaNomeSnapshot.trim(),
            ...(operator?.operatorId.trim()
              ? { id: operator.operatorId.trim() }
              : {}),
          },
        }
      : {}),
    name: row.clienteNomeSnapshot ?? "Consumidor final",
    phone: row.clienteTelefoneSnapshot ?? "",
    protocol: `#${row.numero}`,
    submittedAt: Number.isFinite(submittedAt) ? submittedAt : undefined,
    totalCents: Math.round(row.totalLiquido * 100),
    ...(payment ? { payment } : {}),
    delivery: row.modalidadeAtendimento === "delivery",
    cancelled:
      row.statusEntidade === "cancelado" ||
      row.status === "cancelado" ||
      Boolean(row.adjustmentCancelled),
    deliveryAddress:
      row.modalidadeAtendimento === "delivery" ? row.enderecoEntrega : null,
    productionCancelled: Boolean(
      row.statusEntidade === "cancelado" ||
      row.status === "cancelado" ||
      row.adjustmentCancelled,
    ),
  };
}
export async function customerSource(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const source = await baseCustomerSource(ctx, unit, order);
  if (!source || source.cancelled || source.totalCents === 0) return source;
  const terms = await ctx.db
    .query("orderCreditTerms")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  const interest = terms
    ? creditInstallments(terms.principalCents, terms.plan).reduce(
        (n, p) => n + p.interestCents,
        0,
      )
    : 0;
  return interest
    ? { ...source, totalCents: source.totalCents + interest }
    : source;
}
export async function orderMatchesSearch(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  search?: string,
) {
  if (!normalizeOrderSearch(search)) return true;
  const source = await customerSource(ctx, unit, order);
  if (!source) return false;
  if (matchesOrderContact(search, source.name, source.phone, source.protocol))
    return true;
  return (
    matchOrderProducts(
      await readOrderSearchProducts(ctx, unit, order),
      search ?? "",
    ) !== null
  );
}
export async function registeredBasketNumbers(
  _ctx: Ctx,
  _unit: string,
  _order: BasketOrder,
) {
  void _ctx;
  void _unit;
  void _order;
  return [] as string[];
}
type BriefItem = {
  name: string;
  quantity: number;
  detail?: string | null;
  saleUnit?: SaleUnit;
};
export function briefItemSummary(items: readonly BriefItem[]) {
  const item = items[0];
  if (!item) return "Nenhum item";
  return `${formatSaleQuantity(item.quantity, item.saleUnit)} ${item.name}${item.detail ? ` · ${item.detail}` : ""}${items.length > 1 ? ` · +${formatItemCount(items.length - 1)}` : ""}`;
}
function bagBrief(item: BagResolvedItem): BriefItem {
  return item.pizza
    ? {
        name: `Pizza ${item.pizza.size}`,
        quantity: item.quantity,
        saleUnit: item.saleUnit,
        detail: item.pizza.flavors.map((flavor) => flavor.name).join(" + "),
      }
    : {
        name: item.name,
        quantity: item.quantity,
        saleUnit: item.saleUnit,
        detail: item.option?.label ?? item.legacySizeLabel,
      };
}
/** Caller has already authorized its queue and route; optionally supply only its visible items. */
export async function operationalCardSummary(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  visibleItems?: readonly BriefItem[],
): Promise<OrderCardSummary> {
  const source = await customerSource(ctx, unit, order);
  const charges = source ? await readOrderCharges(ctx, unit, order) : null;
  const journey = await readServiceJourney(ctx, unit, order);
  const paper = await paperRecord(ctx, unit, order);
  const conferenceRecord = await conferenceForOrder(ctx, unit, order);
  const currentConference =
    journey &&
    journey.stage !== "cancelled" &&
    (paper?.submitted || conferenceRecord)
      ? await conferenceSource(ctx, unit, order)
      : null;
  const finalFact =
    journey?.released && conferenceRecord
      ? confirmedConference(
          conferenceRecord,
          currentConference?.fingerprint ?? "",
        )
      : null;
  const preparationFact =
    paper?.submitted &&
    currentConference &&
    paperSubmitted(paper, currentConference.items) &&
    journey &&
    ["ready", "delivery", "delivered", "served", "completed"].includes(
      journey.stage,
    )
      ? paper.submitted.fact
      : null;
  const fact = finalFact ?? preparationFact;
  const person = fact ? await ctx.db.get(fact.actor.operatorId) : null;
  let items = visibleItems;
  const financial = await ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  let payment: OrderCardPayment | undefined = source?.payment;
  if (financial?.receipt) {
    const parts = receivedParts(financial),
      receipt = financial.receipt;
    payment = {
      method: paymentSetMethod(parts, receipt.method),
      ...(source?.payment?.onlinePaidAt !== undefined ? { onlinePaidAt: source.payment.onlinePaidAt } : {}),
      portions: parts,
      receivedCents: netReceived(financial),
      balanceCents: (source?.totalCents ?? 0) - netReceived(financial),
      cashChange: null,
      cashTenderCents: receipt.tenderCents,
      changeCents: receipt.changeCents,
    };
  } else if (financial?.paymentPreference) {
    const choice = financial.paymentPreference;
    payment = {
      ...choice,
      method: choice.portions?.length ? "mixed" : choice.method,
      changeCents:
        choice.cashChange === "change" && choice.cashTenderCents !== null
          ? choice.cashTenderCents -
            (choice.portions
              ?.filter((p) => p.method === "cash")
              .reduce((s, p) => s + p.amountCents, 0) ??
              source?.totalCents ??
              0)
          : choice.cashChange === "exact"
            ? 0
            : null,
      ...(source?.payment?.collectionAt
        ? { collectionAt: source.payment.collectionAt }
        : {}),
    };
  } else if (payment?.portions?.length)
    payment = { ...payment, method: "mixed" };
  if (order.kind === "catalog" && payment) payment = { ...payment, publicCheckout: true };
  let productionForwarded =
    source && "productionCancelled" in source && source.productionCancelled
      ? false
      : source && "productionForwarded" in source
        ? source.productionForwarded
        : undefined;
  if (!items) {
    if (order.kind === "catalog") {
      const row = await ctx.db.get(order.requestId);
      items =
        row?.unit === unit ? currentReceipt(row).bag.items.map(bagBrief) : [];
    } else {
      const storedItems = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect();
      if (source)
        productionForwarded =
          !("productionCancelled" in source && source.productionCancelled) &&
          storedItems.some(
            (item) =>
              item.unit === unit &&
              item.statusEntidade === "ativo" &&
              item.presencialSentAt !== undefined,
          );
      items = storedItems
        .filter(
          (item) => item.unit === unit && item.statusEntidade !== "cancelado",
        )
        .map((item) => ({
          name: item.nomeProdutoSnapshot,
          quantity: item.quantidade,
          saleUnit:
            item.configurationSnapshot?.saleUnit ??
            item.catalogSnapshot?.saleUnit,
        }));
    }
  }
  return {
    ...(charges ? { charges } : {}),
    ...(journey ? { journeyStage: journey.stage } : {}),
    ...(fact
      ? {
          conference: {
            kind: finalFact ? ("handoff" as const) : ("preparation" as const),
            actor: {
              ...(person ? { id: person.operatorId } : {}),
              name: fact.actor.name,
            },
            at: fact.at,
          },
        }
      : journey?.stage === "ready"
        ? { conference: { kind: "pending" as const } }
        : {}),
    itemSummary: briefItemSummary(items),
    service: await readServiceSummary(ctx, unit, order),
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    basketNumbers: await registeredBasketNumbers(ctx, unit, order),
    ...(productionForwarded !== undefined ? { productionForwarded } : {}),
    ...(source
      ? {
          customerName: source.name,
          ...(source.attendant ? { attendant: source.attendant } : {}),
          ...("catalogOrigin" in source && source.catalogOrigin
            ? { catalogOrigin: true }
            : {}),
          ...(source.phone ? { phone: source.phone } : {}),
          ...(source.deliveryAddress
            ? {
                deliveryAddress: {
                  logradouro: source.deliveryAddress.logradouro,
                  numero: source.deliveryAddress.numero,
                  bairro: source.deliveryAddress.bairro,
                  complemento: source.deliveryAddress.complemento,
                  referencia: source.deliveryAddress.referencia,
                  ...("cidade" in source.deliveryAddress
                    ? {
                        cidade: source.deliveryAddress.cidade,
                        uf: source.deliveryAddress.uf,
                      }
                    : {}),
                },
              }
            : {}),
          ...(source.delivery && !source.cancelled
            ? {
                deliveryPayment: buildDeliveryPayment(
                  source.totalCents,
                  financial?.paymentPreference ??
                    deliveryPreference(source.payment),
                  financial?.paymentReview?.kind === "refund" ? { ...financial, issue: financial.paymentReview } : financial,
                ),
              }
            : {}),
          ...(payment ? { payment } : {}),
          totalCents: source.totalCents,
          ...(source.submittedAt !== undefined
            ? { submittedAt: source.submittedAt }
            : {}),
        }
      : {}),
  };
}
export async function operationalCardProjection(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  visibleItems?: readonly BriefItem[],
): Promise<{ cardSummary?: OrderCardSummary }> {
  return {
    cardSummary: await operationalCardSummary(ctx, unit, order, visibleItems),
  };
}

/** Read gate for manual chat: role/unit plus the original delivery/station boundary. */
export async function canReadOperationalOrder(
  ctx: Ctx,
  args: { credential: string; unit: string; order: BasketOrder },
): Promise<boolean> {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (
    !session ||
    !args.unit ||
    args.unit === "*" ||
    (args.order.kind === "catalog" && args.unit !== "matriz") ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    return false;
  const actor = session.operator;
  const source = await customerSource(ctx, args.unit, args.order);
  if (!source) return false;
  let visible =
    isManagerRole(actor.role) ||
    hasOperationalRole(actor, ["atendente"], args.unit);
  if (!visible && hasOperationalRole(actor, ["caixa"], args.unit)) {
    if (args.order.kind === "presencial") visible = true;
    else {
      const row = await ctx.db.get(args.order.requestId);
      visible = Boolean(row?.acceptedOrderId || row?.cancelled);
    }
  }
  if (!visible && hasOperationalRole(actor, ["delivery"], args.unit)) {
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    visible = dispatch?.assignedTo === actor._id;
  }
  if (!visible) {
    const stations = await assignedStations(ctx, actor, args.unit);
    if (stations.includes("separacao")) {
      const conference = await ctx.db
        .query("orderConferences")
        .withIndex("by_order", (q) =>
          q.eq("unit", args.unit).eq("orderKey", cardOrderKey(args.order)),
        )
        .unique();
      visible = Boolean(conference);
    }
    if (!visible && stations.length > 0) {
      if (args.order.kind === "catalog") {
        const request = await ctx.db.get(args.order.requestId);
        const order = request?.acceptedOrderId
          ? await ctx.db.get(request.acceptedOrderId)
          : null;
        if (
          order &&
          order.unit === args.unit &&
          order.requestId === request?._id &&
          request?.attendanceState === "aceito" &&
          order.state === "aceito" &&
          !order.cancelled
        ) {
          for (const route of order.routes) {
            const item = order.receipt.bag.items.find(
              (row) => row.itemKey === route.itemKey,
            );
            if (
              item &&
              canWork(
                stations,
                await stationForItem(ctx, item.productId, route.station),
                false,
              )
            )
              visible = true;
          }
        }
      } else {
        const pedidoId = args.order.pedidoId;
        const pedido = await ctx.db.get(pedidoId);
        if (
          !pedido ||
          pedido.unit !== args.unit ||
          pedido.adjustmentCancelled ||
          ["pago", "cancelado"].includes(pedido.status)
        )
          return false;
        const items = await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId))
          .collect();
        for (const item of items) {
          if (
            item.unit === args.unit &&
            item.statusEntidade === "ativo" &&
            item.presencialSentAt !== undefined &&
            canWork(
              stations,
              await stationForItem(
                ctx,
                item.produtoId,
                item.presencialWorkStation,
              ),
              false,
            )
          )
            visible = true;
        }
      }
    }
  }
  return visible;
}

/** Legacy manual WhatsApp contact keeps its phone check; native ERP chat uses order ownership instead. */
export async function manualContactSource(
  ctx: Ctx,
  args: { credential: string; unit: string; order: BasketOrder },
): Promise<{ phone: string | null; protocol: string } | null> {
  if (!(await canReadOperationalOrder(ctx, args))) return null;
  const source = await customerSource(ctx, args.unit, args.order);
  if (!source) return null;
  const phone = source.phone.replace(/\D/g, "");
  return {
    phone: /^[1-9]\d{9,14}$/.test(phone) ? phone : null,
    protocol: source.protocol,
  };
}

/** Caller applies manualContactSource first. These are existing queue memberships, not inferred progress. */
export async function manualContactQueueContext(
  ctx: Ctx,
  unit: string,
  ref: BasketOrder,
): Promise<{
  deliveryQueue?: string;
  dispatchQueue?: string;
  presencialQueue?: string;
  presencialSection?: "balcao" | "mesa";
}> {
  const [dispatch, financial] = await Promise.all([
    dispatchForOrder(ctx, unit, ref),
    ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", dispatchKey(ref)),
      )
      .unique(),
  ]);
  const dispatchQueue =
    financial?.state === "finalized"
      ? "finalized"
      : dispatch?.state === "delivered"
        ? deliveryFollowUpStage(dispatch) === "returning" ? "delivered" : "settlement"
        : dispatch?.state;
  if (ref.kind === "presencial") {
    const row = await ctx.db.get(ref.pedidoId);
    if (!row || row.unit !== unit) return {};
    const section = presencialSection(row);
    const journey =
      section || row.modalidadeAtendimento === "delivery"
        ? await readServiceJourney(ctx, unit, ref)
        : null;
    const presencialQueue =
      journey?.stage === "draft"
        ? undefined
        : journey?.stage === "cancelled"
          ? "history"
          : journey?.stage;
    return {
      ...(row.modalidadeAtendimento === "delivery" &&
      journey &&
      ["ready", "delivery", "completed"].includes(journey.stage)
        ? { deliveryQueue: journey.deliveryFollowUp ?? journey.stage }
        : {}),
      ...(dispatchQueue ? { dispatchQueue } : {}),
      ...(presencialQueue ? { presencialQueue } : {}),
      ...(section ? { presencialSection: section } : {}),
    };
  }
  const request = await ctx.db.get(ref.requestId);
  if (!request || request.unit !== unit) return {};
  const order = request.acceptedOrderId
    ? await ctx.db.get(request.acceptedOrderId)
    : null;
  if (
    order &&
    (order.unit !== unit ||
      order.requestId !== request._id ||
      request.attendanceState !== "aceito")
  )
    return {};
  const journey = await readServiceJourney(ctx, unit, ref);
  const deliveryQueue =
    journey?.stage === "cancelled"
      ? "history"
      : journey?.stage === "delivered"
        ? "ready"
        : journey?.deliveryFollowUp ?? journey?.stage;
  return {
    ...(deliveryQueue ? { deliveryQueue } : {}),
    ...(dispatchQueue ? { dispatchQueue } : {}),
  };
}
