import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import { currentReceipt } from "../catalog/requests";
import {
  initialDeliveryRates,
  type DeliveryProjection,
} from "../catalog/deliveryContracts";
import { getRuralCustomerCondition } from "../catalog/deliveryFeeUtils";
import { creditInstallments } from "../clients/creditModel";
import { dispatchKey } from "./dispatchContracts";

type Ctx = QueryCtx | MutationCtx;
import type { OrderCharges } from "./orderCardContracts";
export type { OrderCharges } from "./orderCardContracts";
const cents = (value: number) => {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new ConvexError("finance_invalid");
  return value;
};
/** A delivery snapshot is charged once. Dining/collection never resurrect an old fee. */
export function storedDeliveryCents(
  order: Pick<
    Doc<"pedidos">,
    "modalidadeAtendimento" | "fulfillmentAdjustment"
  >,
) {
  return order.modalidadeAtendimento === "delivery" &&
    order.fulfillmentAdjustment?.fulfillment === "delivery"
    ? cents(order.fulfillmentAdjustment.amountCents)
    : 0;
}
export function orderTotalsWithDelivery(
  subtotalCents: number,
  discountCents: number,
  deliveryCents: number,
) {
  const goods = cents(subtotalCents),
    discount = cents(discountCents),
    delivery = cents(deliveryCents);
  const gross = goods + delivery,
    total = Math.max(0, goods - discount) + delivery;
  return { totalBruto: cents(gross) / 100, totalLiquido: cents(total) / 100 };
}
/** Explicit address confirmation captures current approved rates; reads never backfill old orders. */
export async function nativeDeliveryProjection(
  ctx: Ctx,
  order: Doc<"pedidos">,
  address: NonNullable<Doc<"pedidos">["enderecoEntrega"]>,
): Promise<DeliveryProjection> {
  if (order.unit !== "matriz" || order.modalidadeAtendimento !== "delivery")
    throw new ConvexError("change_fulfillment_unavailable");
  if (
    !address.logradouro.trim() ||
    !address.numero.trim() ||
    !address.bairro.trim()
  )
    throw new ConvexError("change_address_required");
  const [settings, profile] = await Promise.all([
    ctx.db
      .query("catalogDeliverySettings")
      .withIndex("by_unit", (q) => q.eq("unit", "matriz"))
      .unique(),
    order.clientRegistrationId ? ctx.db.get(order.clientRegistrationId) : null,
  ]);
  if (profile && profile.unit !== order.unit && profile.unit !== "*")
    throw new ConvexError("client_forbidden");
  const rates = settings ?? initialDeliveryRates;
  const rural = getRuralCustomerCondition(
    profile?.ruralCustomer ?? false,
    [...(profile?.addresses ?? []), address],
    profile?.ruralOverride,
  );
  return {
    unit: "matriz",
    contextVersion: profile?.kind === "general" ? 0 : (profile?.version ?? 0),
    ratesVersion: rates.version,
    fulfillment: "delivery",
    rule: rural ? "rural" : "urban",
    ruleSource:
      profile?.ruralOverride === undefined ? "customer_condition" : "manager",
    amountCents: cents(rural ? rates.ruralCents : rates.urbanCents),
    destination: {
      id: "order-address",
      logradouro: address.logradouro.trim(),
      numero: address.numero.trim(),
      bairro: address.bairro.trim(),
      complemento: address.complemento?.trim() ?? "",
      referencia: address.referencia?.trim() ?? "",
    },
  };
}
export async function readOrderCharges(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
): Promise<OrderCharges | null> {
  const terms = await ctx.db
    .query("orderCreditTerms")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  const interestCents = terms
    ? creditInstallments(terms.principalCents, terms.plan).reduce(
        (n, p) => n + p.interestCents,
        0,
      )
    : 0;
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) return null;
    const receipt = currentReceipt(row);
    const subtotalCents = receipt.bag.items.reduce(
      (sum, item) => sum + item.totalCents,
      0,
    );
    return {
      subtotalCents,
      discountCents: 0,
      deliveryCents: receipt.deliveryCents,
      totalCents:
        receipt.totalCents +
        (row.cancelled || !receipt.totalCents ? 0 : interestCents),
      ...(interestCents && !row.cancelled && receipt.totalCents > 0
        ? { interestCents }
        : {}),
      delivery: receipt.delivery.fulfillment === "delivery",
      deliveryKnown: true,
      consistent: subtotalCents + receipt.deliveryCents === receipt.totalCents,
    };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) return null;
  const items = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
    .collect();
  if (items.some((item) => item.unit !== unit))
    throw new ConvexError("client_forbidden");
  const subtotalCents = items
    .filter((item) => item.statusEntidade === "ativo")
    .reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0);
  const delivery = row.modalidadeAtendimento === "delivery";
  const deliveryCents = storedDeliveryCents(row),
    discountCents = Math.round((row.desconto ?? 0) * 100),
    totalCents = Math.round(row.totalLiquido * 100);
  return {
    subtotalCents,
    discountCents,
    deliveryCents,
    totalCents:
      totalCents + (row.adjustmentCancelled || !totalCents ? 0 : interestCents),
    ...(interestCents && !row.adjustmentCancelled && totalCents > 0
      ? { interestCents }
      : {}),
    delivery,
    deliveryKnown:
      !delivery || row.fulfillmentAdjustment?.fulfillment === "delivery",
    consistent:
      Math.round(
        orderTotalsWithDelivery(subtotalCents, discountCents, deliveryCents)
          .totalLiquido * 100,
      ) === totalCents,
  };
}
