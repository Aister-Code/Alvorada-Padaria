import { v, ConvexError } from "convex/values";
import { query, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { businessAccess } from "../business/profile";
import { currentReceipt } from "../catalog/requests";
import { recipe } from "../catalog/preparationRecipe";
import { normalizeClientSearch } from "../clients/contracts";
import type { BagResolvedItem } from "../catalog/bagContracts";
import {
  deliveryPeriod,
  storeDay,
} from "../operations/deliveryFilterContracts";
import { estimateSettings } from "../operations/deliveryEstimates";
import { financialRecord, financialSource } from "../operations/financeHelpers";
import { dispatchKey } from "../operations/dispatchContracts";
import { netReceived } from "../operations/financeContracts";
import { paymentBreakdown } from "../operations/paymentPlan";
import { storedDeliveryCents } from "../operations/orderDeliveryFees";
import type { BasketOrder } from "../operations/basketContracts";
import {
  nextDate,
  saleCustomer,
  saleWorker,
  saleWorkerRole,
  salesSector,
  salesShift,
  salesWindows,
  summarizeSales,
  type SaleFact,
} from "./managerSalesModel";

const readLimit = 600;
const saleId = v.union(
  v.id("orderFinancialSales"),
  v.id("vendas"),
  v.id("orderCreditTerms"),
);
type SaleSource =
  Doc<"orderFinancialSales"> | Doc<"vendas"> | Doc<"orderCreditTerms">;
type PeopleProjection = {
  customer: boolean;
  attended: boolean;
  generalId?: Id<"clientRegistrations">;
};

async function classification(
  ctx: QueryCtx,
  unit: string,
  order: BasketOrder,
  people?: PeopleProjection,
): Promise<{
  sector: SaleFact["sector"];
  number: string;
  customerId?: Id<"clientRegistrations">;
  attended?: Id<"operators">;
  closed?: Id<"operators">;
} | null> {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit || row.cancelled) return null;
    const receipt = currentReceipt(row);
    const accepted =
      people?.attended && row.acceptedOrderId
        ? await ctx.db.get(row.acceptedOrderId)
        : null;
    return {
      number: receipt.protocol,
      sector:
        receipt.delivery.fulfillment === "delivery" ? "delivery" : "counter",
      customerId: row.registrationId,
      attended:
        accepted?.requestId === row._id && accepted.unit === unit
          ? accepted.acceptedBy.operatorId
          : undefined,
    };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (
    !row ||
    row.unit !== unit ||
    row.adjustmentCancelled ||
    row.statusEntidade !== "ativo" ||
    row.status === "cancelado"
  )
    return null;
  const legacyClient =
    people?.customer && !row.clientRegistrationId && row.clienteId
      ? await ctx.db
          .query("clientRegistrations")
          .withIndex("by_legacy", (q) => q.eq("legacyClientId", row.clienteId!))
          .first()
      : null;
  return {
    number: `#${row.numero}`,
    customerId:
      row.clientRegistrationId ??
      (legacyClient?.unit === unit ? legacyClient._id : undefined),
    attended: row.operadorAberturaId,
    closed: row.operadorFechamentoId,
    sector: row.encomenda
      ? "scheduled"
      : row.modalidadeAtendimento === "delivery"
        ? "delivery"
        : row.modalidadeAtendimento === "mesa"
          ? "table"
          : ["balcao", "consumo_local", "retirada"].includes(
                row.modalidadeAtendimento,
              )
            ? "counter"
            : null,
  };
}
async function saleFact(
  ctx: QueryCtx,
  unit: string,
  source: SaleSource,
  people?: PeopleProjection,
) {
  if (source.unit !== unit) return null;
  if (
    "statusEntidade" in source &&
    (source.status !== "paga" || source.statusEntidade !== "ativo")
  )
    return null;
  const order: BasketOrder =
    "pedidoId" in source
      ? { kind: "presencial", pedidoId: source.pedidoId }
      : source.order;
  const at =
    "fact" in source
      ? source.fact.at
      : "dataVenda" in source
        ? Date.parse(source.dataVenda)
        : source.startedAt;
  if (at === undefined || !Number.isFinite(at)) return null;
  const totalCents =
    "fact" in source
      ? source.totalCents
      : "dataVenda" in source
        ? Math.round(source.totalLiquido * 100)
        : null;
  const classified = await classification(ctx, unit, order, people);
  if (!classified) return null;
  const record = await financialRecord(ctx, unit, order);
  const total =
    record?.accountedTotalCents ??
    totalCents ??
    (await financialSource(ctx, unit, order)).totalCents;
  const fees = record?.paymentFees ?? [];
  const clientId =
    classified.customerId ??
    ("clientId" in source ? source.clientId : undefined);
  return {
    ...classified,
    customerId: clientId === people?.generalId ? undefined : clientId,
    closed:
      "fact" in source
        ? source.fact.actor.operatorId
        : "operadorCaixaId" in source
          ? source.operadorCaixaId
          : classified.closed,
    orderNumber: classified.number,
    number:
      "numero" in source && source.numero
        ? `#${source.numero}`
        : classified.number,
    saleId: source._id,
    legacySaleId: "legacySaleId" in source ? source.legacySaleId : undefined,
    order,
    key: dispatchKey(order),
    at,
    totalCents: total,
    receivedCents: record?.receipt
      ? netReceived(record)
      : totalCents === null
        ? 0
        : total,
    knownCostCents: fees.length
      ? fees.reduce((sum, fee) => sum + fee.retainedCents, 0)
      : null,
    // The catalog has no approved product/packaging cost snapshot per sale.
    variableCostCents: null,
  };
}

async function linkedSale(ctx: QueryCtx, unit: string, order: BasketOrder) {
  return ctx.db
    .query("orderFinancialSales")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .first();
}

type CompletedSale = NonNullable<Awaited<ReturnType<typeof saleFact>>>;

async function saleNumber(ctx: QueryCtx, unit: string, sale: CompletedSale) {
  const legacy = sale.legacySaleId ? await ctx.db.get(sale.legacySaleId) : null;
  return legacy?.unit === unit && legacy.numero
    ? `#${legacy.numero}`
    : sale.number;
}

export const people = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    kind: v.union(v.literal("customer"), v.literal("worker")),
    search: v.string(),
  },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const search = normalizeClientSearch(args.search.trim().slice(0, 100));
    const containsWords = (label: string) => {
      const normalized = normalizeClientSearch(label);
      return search.split(/\s+/).every((word) => normalized.includes(word));
    };
    if (args.kind === "customer") {
      const clients = search
        ? await ctx.db
            .query("clientRegistrations")
            .withSearchIndex("by_search", (q) =>
              q.search("searchText", search).eq("unit", args.unit),
            )
            .take(40)
        : await ctx.db
            .query("clientRegistrations")
            .withIndex("by_unit_code", (q) => q.eq("unit", args.unit))
            .take(12);
      return clients
        .filter(
          (client) => client.kind !== "general" && containsWords(client.name),
        )
        .slice(0, 12)
        .map((client) => {
          const digits = client.phone.replace(/\D/g, "");
          return {
            id: client._id,
            name: client.name,
            detail: digits.length >= 4 ? `Final ${digits.slice(-4)}` : null,
          };
        });
    }
    const operators = await ctx.db.query("operators").collect();
    return operators
      .filter(
        (operator) =>
          (operator.units.includes(args.unit) ||
            operator.units.includes("*")) &&
          operator.role !== "superadmin" &&
          containsWords(`${operator.name} ${operator.operatorId}`),
      )
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "pt-BR") ||
          a.operatorId.localeCompare(b.operatorId),
      )
      .slice(0, 12)
      .map((operator) => ({
        id: operator._id,
        name: operator.name,
        detail: operator.operatorId,
      }));
  },
});

export const read = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    sector: salesSector,
    shift: salesShift,
    from: v.optional(v.string()),
    through: v.optional(v.string()),
    customer: v.optional(saleCustomer),
    worker: v.optional(v.object({ id: saleWorker, role: saleWorkerRole })),
    includeSales: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const today = storeDay(Date.now());
    const from = args.from ?? today,
      through = args.through ?? today;
    const period = deliveryPeriod({ from, through })!;
    const days = Math.round((period.end - period.start) / 86_400_000);
    if (days > 31 || through > today)
      throw new ConvexError("manager_sales_period_invalid");
    const previousFrom = nextDate(from, -days),
      previousThrough = nextDate(from, -1);
    const { start, end } = deliveryPeriod({
      from: previousFrom,
      through: nextDate(through, 1),
    })!;
    const [sales, legacy, credit, settings, registry] = await Promise.all([
      ctx.db
        .query("orderFinancialSales")
        .withIndex("by_unit_fact", (q) =>
          q.eq("unit", args.unit).gte("fact.at", start).lt("fact.at", end),
        )
        .order("desc")
        .take(readLimit + 1),
      ctx.db
        .query("vendas")
        .withIndex("by_unit_data", (q) =>
          q
            .eq("unit", args.unit)
            .gte("dataVenda", new Date(start).toISOString())
            .lt("dataVenda", new Date(end).toISOString()),
        )
        .order("desc")
        .take(readLimit + 1),
      ctx.db
        .query("orderCreditTerms")
        .withIndex("by_unit_started", (q) =>
          q.eq("unit", args.unit).gte("startedAt", start).lt("startedAt", end),
        )
        .order("desc")
        .take(readLimit + 1),
      estimateSettings(ctx, args.unit),
      args.customer === "none"
        ? ctx.db
            .query("clientRegistry")
            .withIndex("by_key", (q) => q.eq("key", "clients"))
            .unique()
        : null,
    ]);
    const people = {
      customer: args.customer !== undefined,
      attended: args.worker?.role === "attended",
      generalId: registry?.generalId,
    };
    const rows: CompletedSale[] = [];
    const seen = new Set<string>();
    for (const sale of sales.slice(0, readLimit)) {
      const fact = await saleFact(ctx, args.unit, sale, people);
      if (fact && !seen.has(fact.key)) {
        rows.push(fact);
        seen.add(fact.key);
      }
    }
    for (const sale of legacy.slice(0, readLimit)) {
      if (sale.status !== "paga" || sale.statusEntidade !== "ativo") continue;
      const order = { kind: "presencial" as const, pedidoId: sale.pedidoId };
      if (seen.has(dispatchKey(order))) continue;
      if (await linkedSale(ctx, args.unit, order)) continue;
      const fact = await saleFact(ctx, args.unit, sale, people);
      if (fact) {
        rows.push(fact);
        seen.add(fact.key);
      }
    }
    for (const terms of credit.slice(0, readLimit)) {
      if (terms.startedAt === undefined || seen.has(dispatchKey(terms.order)))
        continue;
      if (await linkedSale(ctx, args.unit, terms.order)) continue;
      const fact = await saleFact(ctx, args.unit, terms, people);
      if (fact) {
        rows.push(fact);
        seen.add(fact.key);
      }
    }
    const windows = salesWindows(settings?.periods ?? []);
    const filters = {
      sector: args.sector,
      shift: args.shift,
      customer: args.customer,
      worker: args.worker,
    };
    const { sales: current, ...result } = summarizeSales(
      rows,
      { ...filters, from, through },
      windows,
    );
    const previous = summarizeSales(
      rows,
      { ...filters, from: previousFrom, through: previousThrough },
      windows,
    );
    return {
      ...result,
      sales: args.includeSales
        ? await Promise.all(
            current
              .sort((a, b) => b.at - a.at || a.key.localeCompare(b.key))
              .map(async (row) => ({
                id: row.saleId,
                number: await saleNumber(ctx, args.unit, row),
                at: row.at,
                sector: row.sector,
                totalCents: row.totalCents,
              })),
          )
        : null,
      previousCount: previous.count,
      from,
      through,
      windows,
      limited: [sales, legacy, credit].some(
        (items) => items.length > readLimit,
      ),
    };
  },
});

function itemNotes(configuration?: BagResolvedItem, note?: string) {
  if (!configuration) return note ? [note] : [];
  const details = recipe(configuration);
  return [
    details.sizeLabel,
    details.border,
    ...details.sections.flatMap((part) => [
      part.label,
      ...part.additions,
      ...part.removals,
    ]),
    note || details.note,
  ].filter((value): value is string => Boolean(value));
}

async function saleItems(ctx: QueryCtx, unit: string, order: BasketOrder) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) return null;
    const receipt = currentReceipt(row);
    return {
      deliveryCents: receipt.deliveryCents,
      discountCents: 0,
      items: receipt.bag.items.map((item) => ({
        category: item.categoryName,
        key: item.itemKey,
        name: item.name,
        quantity: item.quantity,
        saleUnit: item.saleUnit,
        totalCents: item.totalCents,
        notes: itemNotes(item),
      })),
    };
  }
  const pedido = await ctx.db.get(order.pedidoId);
  if (!pedido || pedido.unit !== unit) return null;
  const rows = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
    .collect();
  return {
    deliveryCents: storedDeliveryCents(pedido),
    discountCents: Math.round((pedido.desconto ?? 0) * 100),
    items: rows
      .filter((item) => item.unit === unit && item.statusEntidade === "ativo")
      .map((item) => ({
        category: item.configurationSnapshot?.categoryName || item.categoriaProdutoSnapshot,
        key: item._id,
        name: item.nomeProdutoSnapshot,
        quantity: item.quantidade,
        saleUnit: item.configurationSnapshot?.saleUnit ?? "unidade",
        totalCents: Math.round(item.subtotal * 100),
        notes: itemNotes(item.configurationSnapshot, item.observacaoItem),
      })),
  };
}

export const detail = query({
  args: { credential: v.string(), unit: v.string(), id: saleId },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const source = await ctx.db.get(args.id);
    if (!source || source.unit !== args.unit) return null;
    const sale = await saleFact(ctx, args.unit, source);
    if (
      !sale ||
      (!("fact" in source) && (await linkedSale(ctx, args.unit, sale.order)))
    )
      return null;
    const [number, basket, record] = await Promise.all([
      saleNumber(ctx, args.unit, sale),
      saleItems(ctx, args.unit, sale.order),
      financialRecord(ctx, args.unit, sale.order),
    ]);
    if (!basket) return null;
    const payments = record?.receipt
      ? paymentBreakdown(record)
      : "payments" in source
        ? (source.payments ?? [])
        : [];
    const method =
      "formaPagamento" in source
        ? source.formaPagamento
        : "method" in source
          ? source.method
          : "Crediário";
    const receivedCents = Math.max(
      0,
      Math.min(sale.totalCents, sale.receivedCents),
    );
    return {
      ...basket,
      number,
      orderNumber: sale.orderNumber === number ? null : sale.orderNumber,
      at: sale.at,
      sector: sale.sector,
      totalCents: sale.totalCents,
      receivedCents,
      balanceCents: sale.totalCents - receivedCents,
      method,
      payments,
      costCents: sale.variableCostCents,
      knownCostCents: sale.knownCostCents,
    };
  },
});

const businessSectors = ["padaria", "lanchonete", "pizzaria", "conveniencia", "sem_setor"] as const;
type BusinessSector = typeof businessSectors[number];

function businessSector(category: string): BusinessSector {
  const key = normalizeClientSearch(category);
  switch (key) {
    case "padaria": return "padaria";
    case "lanches":
    case "lanchonete": return "lanchonete";
    case "pizzas":
    case "pizzaria": return "pizzaria";
    case "conveniencia": return "conveniencia";
    default: return "sem_setor";
  }
}

// Use the same sale key for the legacy and current records. Allocate the net
// total over the recorded line values, including order-wide adjustments.
export function allocateCashSectors(items: { category: string; totalCents: number }[], totalCents: number) {
  const weights = new Map<BusinessSector, number>();
  for (const item of items) {
    if (item.totalCents <= 0) continue;
    const sector = businessSector(item.category);
    weights.set(sector, (weights.get(sector) ?? 0) + item.totalCents);
  }
  const weight = [...weights.values()].reduce((sum, cents) => sum + cents, 0);
  if (!weight) return [{ sector: "sem_setor" as const, cents: totalCents }];
  let seen = 0;
  let assigned = 0;
  return businessSectors.flatMap(sector => {
    const sectorWeight = weights.get(sector);
    if (!sectorWeight) return [];
    seen += sectorWeight;
    const next = Math.round(totalCents * seen / weight);
    const cents = next - assigned;
    assigned = next;
    return [{ sector, cents }];
  });
}

export const cashSectors = query({
  args: { credential: v.string(), unit: v.string(), from: v.string(), through: v.string() },
  handler: async (ctx, args) => {
    await businessAccess(ctx, args);
    const period = deliveryPeriod(args);
    const today = storeDay(Date.now());
    if (!period || !Number.isFinite(period.start) || !Number.isFinite(period.end) ||
        period.end <= period.start || period.end - period.start > 31 * 86_400_000 || args.through > today)
      throw new ConvexError("manager_sales_period_invalid");
    return confirmedSalesTotals(ctx, args.unit, period, true);
  },
});

export async function confirmedSalesTotals(ctx: QueryCtx, unit: string, { start, end }: { start: number; end: number }, bySector = false) {
    const [current, legacy] = await Promise.all([
      ctx.db.query("orderFinancialSales").withIndex("by_unit_fact", q =>
        q.eq("unit", unit).gte("fact.at", start).lt("fact.at", end)).order("desc").take(readLimit + 1),
      ctx.db.query("vendas").withIndex("by_unit_data", q =>
        q.eq("unit", unit).gte("dataVenda", new Date(start).toISOString()).lt("dataVenda", new Date(end).toISOString()))
        .filter(q => q.and(q.eq(q.field("status"), "paga"), q.eq(q.field("statusEntidade"), "ativo")))
        .order("desc").take(readLimit + 1),
    ]);
    const seen = new Set<string>();
    const totals = businessSectors.map(sector => ({ sector, cents: 0, count: 0 }));
    let soldCents = 0;
    for (const source of [...current.slice(0, readLimit), ...legacy.slice(0, readLimit)]) {
      const sale = await saleFact(ctx, unit, source);
      if (!sale || seen.has(sale.key) || (!("fact" in source) && await linkedSale(ctx, unit, sale.order))) continue;
      seen.add(sale.key);
      soldCents += sale.totalCents;
      if (!bySector) continue;
      const basket = await saleItems(ctx, unit, sale.order);
      for (const entry of allocateCashSectors(basket?.items ?? [], sale.totalCents)) {
        const row = totals[businessSectors.indexOf(entry.sector)];
        row.cents += entry.cents;
        row.count++;
      }
    }
    return { soldCents, count: seen.size, totals, limited: current.length > readLimit || legacy.length > readLimit };
}
