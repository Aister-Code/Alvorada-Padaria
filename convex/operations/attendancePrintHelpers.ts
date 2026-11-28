import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { changeSource, effectiveReceipt } from "./changesHelpers";
import { financialRecord } from "./financeHelpers";
import { readOrderCharges } from "./orderDeliveryFees";
import { netReceived } from "./financeContracts";
import { cashHandoffSnapshot } from "./cashHandoffHelpers";
import { conferenceForOrder, conferenceSource } from "./fulfillment";
import { confirmedConference } from "./fulfillmentContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { ownsDispatch } from "./dispatchAccess";
import { customerSource } from "./orderCardHelpers";
import { recipe } from "../catalog/preparationRecipe";
import { businessErrors } from "../business/contracts";
import { assignedOrderSector } from "../venda/presencialClassification";
import { isValidSaleQuantity } from "../catalog/saleQuantity";
import type { BasketOrder } from "./basketContracts";
import type {
  AttendancePrintDocument,
  PrintedPayment,
} from "./attendancePrintContracts";

type Ctx = MutationCtx | QueryCtx;
export const printingActor = (actor: Doc<"operators">) => ({
  operatorId: actor._id,
  name: actor.name,
  role: actor.role,
});
export async function printHash(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
export function validPrintRequest(value: string) {
  return /^[a-f0-9]{64}$/.test(value);
}
export async function attendancePrintAccess(
  ctx: Ctx,
  args: { credential: string; unit: string },
  order?: BasketOrder,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    args.unit !== "matriz" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  const actor = session.operator;
  if (
    !hasOperationalRole(
      actor,
      ["gerente", "caixa", "atendente", "financeiro"],
      args.unit,
    )
  ) {
    if (!hasOperationalRole(actor, ["delivery"], args.unit) || !order)
      throw new ConvexError("client_forbidden");
    ownsDispatch(
      actor,
      await dispatchForOrder(ctx, args.unit, order),
      "delivery",
    );
  }
  if (order) {
    const row =
      order.kind === "catalog"
        ? await ctx.db.get(order.requestId)
        : await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== args.unit)
      throw new ConvexError("print_unavailable");
  }
  return actor;
}
const cents = (value: number) => Number.isSafeInteger(value) && value >= 0;
async function publicActor(
  ctx: Ctx,
  value: { name: string; operatorId: Doc<"operators">["_id"] },
) {
  const actor = await ctx.db.get(value.operatorId);
  return {
    name: value.name,
    ...(actor?.operatorId ? { id: actor.operatorId } : {}),
  };
}
export async function printPayments(
  ctx: Ctx,
  record: Doc<"orderFinancialRecords"> | null,
): Promise<PrintedPayment[]> {
  if (!record?.receipt) return [];
  const values = [record.receipt, ...(record.supplements ?? [])];
  return Promise.all(
    values.map(async (value, index) => ({
      key: index === 0 ? "receipt" : `supplement:${index - 1}`,
      method: value.method,
      amountCents: value.amountCents,
      at: value.fact.at,
      actor: await publicActor(ctx, value.fact.actor),
      tenderCents: value.tenderCents,
      changeCents: value.changeCents,
      ...(value.tipCents ? { tipCents: value.tipCents } : {}),
    })),
  );
}
export async function paymentKeysForVersions(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  from: number,
  through: number,
  current: PrintedPayment[],
): Promise<string[]> {
  if (
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(through) ||
    from < 0 ||
    through <= from
  )
    throw new ConvexError("print_invalid");
  const events = await ctx.db
    .query("orderFinancialEvents")
    .withIndex("by_order_version", (q) =>
      q
        .eq("unit", unit)
        .eq("orderKey", dispatchKey(order))
        .gt("version", from)
        .lte("version", through),
    )
    .collect();
  const keys: string[] = [];
  for (const event of events) {
    if (!["receive", "receive_supplement"].includes(event.action)) continue;
    type PaymentFact = {
      method: string;
      amountCents: number;
      fact: { at: number };
    };
    const after = JSON.parse(event.after) as {
      receipt?: PaymentFact;
      supplements?: PaymentFact[];
    };
    const key =
      event.action === "receive"
        ? "receipt"
        : `supplement:${(after.supplements?.length ?? 0) - 1}`;
    const original =
      event.action === "receive" ? after.receipt : after.supplements?.at(-1);
    const latest = current.find((payment) => payment.key === key);
    if (
      !original ||
      !latest ||
      latest.method !== original.method ||
      latest.amountCents !== original.amountCents ||
      latest.at !== original.fact.at
    )
      throw new ConvexError("print_payment_unavailable");
    keys.push(key);
  }
  if (!keys.length) throw new ConvexError("print_payment_unavailable");
  return [...new Set(keys)];
}
export async function attendancePrintSnapshot(
  ctx: Ctx,
  args: { credential: string; unit: string; order: BasketOrder },
) {
  const actor = await attendancePrintAccess(ctx, args, args.order);
  const baseSource = await changeSource(ctx, args.unit, args.order);
  const charges = await readOrderCharges(ctx, args.unit, args.order);
  const interestCents = charges?.interestCents ?? 0;
  const source = {
    ...baseSource,
    totalCents: baseSource.totalCents + interestCents,
  };
  if (source.cancelled || !source.items.length)
    throw new ConvexError("print_unavailable");
  const company = await ctx.db
    .query("businessProfiles")
    .withIndex("by_unit", (q) => q.eq("unit", args.unit))
    .unique();
  const record = await financialRecord(ctx, args.unit, args.order);
  const customer = await customerSource(ctx, args.unit, args.order);
  const payments = await printPayments(ctx, record);
  const native =
    args.order.kind === "presencial"
      ? await ctx.db.get(args.order.pedidoId)
      : null;
  if (native && native.statusEntidade !== "ativo")
    throw new ConvexError("print_unavailable");
  const catalog =
    args.order.kind === "catalog"
      ? await ctx.db.get(args.order.requestId)
      : null;
  const modality = native
    ? assignedOrderSector(native) === "encomendas"
      ? "Encomenda"
      : native.modalidadeAtendimento === "mesa"
        ? `Mesa${source.comanda?.tableKey ? ` · ${source.comanda.tableKey}` : ""}`
        : native.modalidadeAtendimento === "delivery"
          ? "Delivery"
          : "Balcão"
    : catalog && effectiveReceipt(catalog).delivery.fulfillment === "delivery"
      ? "Delivery"
      : "Retirada";
  const nativeItems = native
    ? await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", native._id))
        .collect()
    : [];
  const items: AttendancePrintDocument["items"] = source.items.map((item) => {
    const details: AttendancePrintDocument["items"][number]["details"] = [];
    if (item.configuration) {
      const prepared = recipe(item.configuration);
      if (prepared.size)
        details.push({ label: prepared.sizeLabel, text: prepared.size });
      if (prepared.border)
        details.push({ label: "Borda", text: prepared.border });
      for (const section of prepared.sections) {
        if (
          section.label &&
          !["Retiradas", "Adicionais"].includes(section.label)
        )
          details.push({ label: section.label, text: "" });
        if (section.additions.length)
          details.push({
            label: "Adicionais",
            text: section.additions.join(", "),
          });
        if (section.removals.length)
          details.push({
            label: "Retiradas",
            text: section.removals.join(", "),
          });
      }
      if (prepared.note)
        details.push({ label: "Observação", text: prepared.note });
    } else if (item.note)
      details.push({ label: "Observação", text: item.note });
    const stored = nativeItems.find((value) => value._id === item.key);
    return {
      key: item.key,
      name: item.name,
      quantity: item.quantity,
      saleUnit: item.configuration?.saleUnit ?? "unidade",
      subtotalCents: stored
        ? Math.round(stored.subtotal * 100)
        : (item.configuration?.totalCents ??
          Math.round(item.unitCents * item.quantity)),
      details,
    };
  });
  const subtotalCents = items.reduce(
    (total, item) => total + item.subtotalCents,
    0,
  );
  const receivedCents = record ? netReceived(record) : 0;
  const conference = await conferenceForOrder(ctx, args.unit, args.order);
  const review = conference
    ? await conferenceSource(ctx, args.unit, args.order)
    : null;
  const reviewer =
    conference && review
      ? (confirmedConference(conference, review.fingerprint)?.actor ??
        (conference.fingerprint === review.fingerprint
          ? conference.owner?.actor
          : undefined))
      : undefined;
  const conferenceReviewer = reviewer ? await publicActor(ctx, reviewer) : null;
  const cash = await cashHandoffSnapshot(ctx, args.unit, args.order);
  const deliveryPayment = cash.delivery
    ? {
        parts: cash.parts,
        tenderCents: cash.tenderCents,
        changeCents: cash.changeCents,
        cashCents: cash.cashCents,
        invalid: cash.invalid,
        fundCents: cash.fundCents,
        acknowledged: cash.acknowledged,
      }
    : undefined;
  if (
    !cents(source.totalCents) ||
    !cents(source.discountCents) ||
    !cents(source.deliveryCents) ||
    !cents(receivedCents) ||
    subtotalCents -
      source.discountCents +
      source.deliveryCents +
      interestCents !==
      source.totalCents ||
    items.some(
      (item) =>
        !cents(item.subtotalCents) ||
        !isValidSaleQuantity(
          item.quantity,
          item.saleUnit === "kg" ? "kg" : "unidade",
        ),
    ) ||
    payments.some(
      (payment) => !cents(payment.amountCents) || payment.amountCents <= 0,
    )
  )
    throw new ConvexError("print_total_conflict");
  const fingerprint = await printHash(
    JSON.stringify([
      source.fingerprint,
      record,
      company?.identity,
      company?.version,
      conferenceReviewer,
      deliveryPayment,
    ]),
  );
  return {
    actor,
    source,
    company: company?.identity ?? null,
    companyReady: Boolean(
      company && !Object.keys(businessErrors(company.identity)).length,
    ),
    items,
    subtotalCents,
    ...(interestCents ? { interestCents } : {}),
    receivedCents,
    refundedCents: (record?.refunds ?? []).reduce(
      (sum, payment) => sum + payment.amountCents,
      0,
    ),
    balanceCents: source.totalCents - receivedCents,
    payments,
    attendant: customer?.attendant ?? null,
    conferenceReviewer,
    deliveryPayment,
    modality,
    fingerprint,
    paymentIssue: Boolean(record?.issue),
    recordVersion: record?.version ?? 0,
  };
}
