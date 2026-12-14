import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { Doc } from "../_generated/dataModel";
import { ConvexError } from "convex/values";
import { dispatchKey } from "./dispatchContracts";
import { paymentDestinations } from "./accountingPaymentLinks";
import { creditInstallments } from "../clients/creditModel";
import {
  originalCardPayments,
  type PaymentFeeInput,
} from "./deliveryRefundContracts";
import type { BasketOrder } from "./basketContracts";
import { changeSource } from "./changesHelpers";
import { presencialSection } from "../venda/presencialClassification";
import { productionSectorFor } from "../catalog/attendanceContracts";
import {
  allocateCents,
  positionDifference,
  unclassifiedPosition,
  type Allocation,
  type Position,
} from "./accountingContracts";
type Ctx = MutationCtx | QueryCtx;

/** Book only the measured retained cost, and only its difference on reconciliation. */
export async function postPaymentFee(
  ctx: MutationCtx,
  record: Doc<"orderFinancialRecords">,
  input: PaymentFeeInput,
  fact: NonNullable<Doc<"orderFinancialRecords">["receipt"]>["fact"],
  version: number,
) {
  const payment = originalCardPayments(record).find(
    (part) => part.sourceKey === input.sourceKey,
  );
  if (
    !payment ||
    !Number.isSafeInteger(input.retainedCents) ||
    input.retainedCents < 0 ||
    input.retainedCents > payment.amountCents ||
    !input.reference.trim() ||
    input.reference.trim().length > 120
  )
    throw new ConvexError("finance_invalid_fee");
  const previous = record.paymentFees?.find(
    (fee) => fee.sourceKey === input.sourceKey,
  );
  const delta = (previous?.retainedCents ?? 0) - input.retainedCents;
  const sourceKey = `payment-fee:${record._id}:${input.sourceKey}:${version}`;
  if (
    delta &&
    !(await ctx.db
      .query("accountingEntries")
      .withIndex("by_source", (q) => q.eq("sourceKey", sourceKey))
      .unique())
  ) {
    const feeAccount = await account(ctx, "fees");
    if (!feeAccount) throw new ConvexError("finance_fee_account_required");
    const line: Allocation = {
      key: "fees",
      category: "Taxas de recebimento",
      sector: null,
      accountKey: "fees",
      account: feeAccount,
      cents: delta,
    };
    await ctx.db.insert("accountingEntries", {
      unit: record.unit,
      order: record.order,
      sourceKey,
      kind: "adjustment",
      fact,
      deltaCents: delta,
      lines: [line],
      position: {
        origin: await originForOrder(ctx, record.order, record.unit),
        lines: [{ ...line, cents: -input.retainedCents }],
      },
    });
  }
  return [
    ...(record.paymentFees ?? []).filter(
      (fee) => fee.sourceKey !== input.sourceKey,
    ),
    {
      ...input,
      reference: input.reference.trim(),
      grossCents: payment.amountCents,
      fact,
    },
  ];
}

export async function originForOrder(
  ctx: Ctx,
  order: BasketOrder,
  unit?: string,
): Promise<Position["origin"]> {
  if (order.kind === "catalog") return "delivery";
  const row = await ctx.db.get(order.pedidoId);
  if (!row || (unit && row.unit !== unit)) return "unknown";
  if (row.modalidadeAtendimento === "delivery") return "delivery";
  const section = presencialSection(row);
  return section === "mesa"
    ? "table"
    : section === "balcao"
      ? "counter"
      : "unknown";
}

/** Captured only when a new branch movement occurs; never used to recalculate old sales. */
async function branchAccountingSource(ctx: Ctx, unit: string, order: BasketOrder) {
  if (unit !== "filial-1" || order.kind !== "presencial")
    throw new ConvexError("account_invalid");
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) throw new ConvexError("account_invalid");
  const rows = await ctx.db.query("itensPedido").withIndex("by_pedido", q => q.eq("pedidoId", row._id)).collect();
  if (rows.some(i => i.unit !== unit)) throw new ConvexError("account_invalid");
  return {
    cancelled: row.status === "cancelado" || Boolean(row.adjustmentCancelled),
    totalCents: Math.round(row.totalLiquido * 100),
    deliveryCents: row.fulfillmentAdjustment?.amountCents ?? 0,
    items: rows.filter(i => i.statusEntidade === "ativo").map(i => ({
      productId: i.produtoId,
      quantity: i.quantidade,
      unitCents: Math.round(i.subtotal * 100) / i.quantidade,
      configuration: i.configurationSnapshot,
    })),
  };
}

export async function postLegacySaleAccounting(ctx: MutationCtx, saleId: Id<"vendas">) {
  const sale = await ctx.db.get(saleId);
  if (!sale || sale.status !== "paga" || sale.statusEntidade !== "ativo")
    throw new ConvexError("account_invalid");
  const sourceKey = `legacy-sale:${saleId}`;
  if (await ctx.db.query("accountingEntries").withIndex("by_source", q => q.eq("sourceKey", sourceKey)).unique()) return;
  const total = Math.round(sale.totalLiquido * 100);
  if (!Number.isSafeInteger(total) || total < 0) throw new ConvexError("account_invalid_amount");
  const order = { kind: "presencial" as const, pedidoId: sale.pedidoId };
  const actor = await ctx.db.get(sale.operadorCaixaId);
  if (!actor) throw new ConvexError("account_invalid");
  const position = await financialPosition(ctx, sale.unit, order, total);
  if (position.lines.reduce((n, l) => n + l.cents, 0) !== total)
    throw new ConvexError("account_invalid_amount");
  await ctx.db.insert("accountingEntries", {
    unit: sale.unit, order, legacySaleId: saleId, sourceKey, kind: "sale",
    fact: { at: Date.parse(sale.dataVenda), actor: { operatorId: sale.operadorCaixaId, name: sale.operadorCaixaNomeSnapshot, role: actor.role } },
    deltaCents: total, position, lines: position.lines,
  });
}
async function account(ctx: Ctx, key: string) {
  const row = await ctx.db
    .query("financialAccounts")
    .withIndex("by_default", (q) => q.eq("defaultKey", key))
    .unique();
  const kind = key === "returns" ? "deduction" : key === "fees" ? "expense" : "revenue";
  return row?.active && row.kind === kind
    ? { id: row._id, code: row.code, name: row.name, version: row.version }
    : undefined;
}
export async function financialPosition(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  total: number,
): Promise<Position> {
  const origin = await originForOrder(ctx, order, unit);
  const source = unit === "matriz"
    ? await changeSource(ctx, unit, order)
    : await branchAccountingSource(ctx, unit, order);
  const terms = await ctx.db
    .query("orderCreditTerms")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  const interest =
    source.cancelled || source.totalCents === 0 || !terms
      ? 0
      : creditInstallments(terms.principalCents, terms.plan).reduce(
          (n, p) => n + p.interestCents,
          0,
        );
  const delivery = Math.min(total - interest, source.deliveryCents),
    goods = total - interest - delivery;
  if (goods < 0) throw new ConvexError("credit_conflict");
  const items = source.items.filter((i) => i.quantity > 0);
  const weights = items.map((i) => i.quantity * i.unitCents);
  if (!weights.every((w) => Number.isSafeInteger(w) && w >= 0))
    return unclassifiedPosition(total, origin);
  const cents = allocateCents(goods, weights),
    salesAccount = await account(ctx, "sales"),
    deliveryAccount = await account(ctx, "delivery");
  const lines: Allocation[] = [];
  if (weights.some((w) => w > 0))
    for (let index = 0; index < items.length; index++) {
      if (cents[index] === 0) continue;
      const item = items[index],
        product = await ctx.db.get(item.productId);
      const categoryId = item.configuration?.categoryId ?? product?.categoryId;
      const category = categoryId ? await ctx.db.get(categoryId) : null;
      const name =
        item.configuration?.categoryName ??
        category?.name ??
        "Não classificado";
      const sector =
        product && category ? productionSectorFor(product, category) : null;
      lines.push({
        key: categoryId ? `category:${categoryId}` : "unknown",
        category: name,
        sector,
        accountKey: "sales",
        ...(salesAccount ? { account: salesAccount } : {}),
        cents: cents[index],
      });
    }
  else if (goods)
    lines.push({
      ...unclassifiedPosition(goods, origin).lines[0],
      ...(salesAccount ? { account: salesAccount } : {}),
    });
  if (delivery)
    lines.push({
      key: "delivery",
      category: "Entrega",
      sector: "delivery",
      accountKey: "delivery",
      ...(deliveryAccount ? { account: deliveryAccount } : {}),
      cents: delivery,
    });
  if (interest) {
    const interestAccount = terms?.plan.interestAccountId
      ? await ctx.db.get(terms.plan.interestAccountId)
      : null;
    if (!interestAccount?.active || interestAccount.kind !== "revenue")
      throw new ConvexError("credit_interest_account_required");
    lines.push({
      key: "credit_interest",
      category: "Juros de venda a prazo",
      sector: null,
      accountKey: "credit_interest",
      account: {
        id: interestAccount._id,
        code: interestAccount.code,
        name: interestAccount.name,
        version: interestAccount.version,
      },
      cents: interest,
    });
  }
  // Group equal immutable classifications before storing the position.
  const grouped = new Map<string, Allocation>();
  for (const line of lines) {
    const key = `${line.key}:${line.sector}`;
    const old = grouped.get(key);
    grouped.set(key, { ...line, cents: (old?.cents ?? 0) + line.cents });
  }
  return { origin, lines: [...grouped.values()] };
}
export async function postAccounting(
  ctx: MutationCtx,
  args: {
    unit: string;
    order: BasketOrder;
    saleId: Id<"orderFinancialSales">;
    sourceKey: string;
    kind: "sale" | "adjustment" | "reclassification";
    total: number;
    previous: number;
    fact: {
      at: number;
      actor: { operatorId: Id<"operators">; name: string; role: string };
    };
  },
) {
  if (!["matriz", "filial-1"].includes(args.unit))
    throw new ConvexError("account_invalid");
  const sale = await ctx.db.get(args.saleId);
  if (!sale || sale.unit !== args.unit || dispatchKey(sale.order) !== dispatchKey(args.order))
    throw new ConvexError("account_invalid");
  if (
    await ctx.db
      .query("accountingEntries")
      .withIndex("by_source", (q) => q.eq("sourceKey", args.sourceKey))
      .unique()
  )
    return;
  const last = await ctx.db
    .query("accountingEntries")
    .withIndex("by_sale", (q) => q.eq("saleId", args.saleId))
    .order("desc")
    .first();
  const after = await financialPosition(ctx, args.unit, args.order, args.total);
  const before =
    args.kind === "sale"
      ? { origin: after.origin, lines: [] }
      : (last?.position ?? unclassifiedPosition(args.previous, after.origin));
  let lines = positionDifference(before, after);
  if (!lines.length && args.kind !== "sale") return;
  const delta = args.total - args.previous;
  if (args.kind === "adjustment" && delta < 0) {
    const returns = await account(ctx, "returns");
    const previousDelivery = before.lines
      .filter((line) => line.key === "delivery")
      .reduce((sum, line) => sum + line.cents, 0);
    const nextDelivery = after.lines
      .filter((line) => line.key === "delivery")
      .reduce((sum, line) => sum + line.cents, 0);
    const goodsReduction = Math.max(
      0,
      args.previous - previousDelivery - (args.total - nextDelivery),
    );
    const amounts = allocateCents(
      goodsReduction,
      lines.map((line) =>
        line.key === "delivery" ? 0 : Math.max(0, -line.cents),
      ),
    );
    lines = lines.flatMap((line, index) => {
      if (!amounts[index]) return [line];
      const refund = {
        ...line,
        cents: -amounts[index],
        accountKey: "returns",
        account: returns,
      };
      return line.cents === refund.cents
        ? [refund]
        : [{ ...line, cents: line.cents - refund.cents }, refund];
    });
  }
  if (lines.reduce((n, l) => n + l.cents, 0) !== delta)
    throw new Error("accounting_position_mismatch");
  await ctx.db.insert("accountingEntries", {
    unit: args.unit,
    order: args.order,
    saleId: args.saleId,
    sourceKey: args.sourceKey,
    kind: args.kind,
    fact: args.fact,
    deltaCents: delta,
    position: after,
    lines,
    destinations: paymentDestinations(await ctx.db.query("orderFinancialRecords")
      .withIndex("by_order", q => q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order))).unique()),
  });
}
