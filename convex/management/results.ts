import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { requireManagerSession } from "../auth/sessionUtils";
import { isOwnerRole } from "../auth/rolePermissions";
import { actorFact } from "../stock/ledger";
import { commercialSectorLabels } from "../catalog/productReviewContracts";
import { dispatchKey } from "../operations/dispatchContracts";
import { commissionTarget, fixedCostFields } from "./resultsContracts";
import {
  commissionKey,
  dayAt,
  dayMs,
  distribute,
  localDay,
  nextMonth,
  unitKeys,
  validDay,
  validMonth,
} from "./resultsModel";

const scope = { credential: v.string(), unit: v.string() };
const interval = v.object({ from: v.string(), to: v.string() });
type Interval = { from: string; to: string };
type Sale = NonNullable<Doc<"saleConfirmations">["results"]>;
type Sector = keyof typeof commercialSectorLabels;
type Fact = {
  at: number;
  sector?: Sector;
  productId?: Id<"products">;
  quantityMilli?: number;
  confirmed?: number;
  discounts?: number;
  returns?: number;
  adjustment?: number;
  fee?: number;
  variable?: number;
  packaging?: number;
  losses?: number;
  legacyCommission?: number;
  ruleId?: Id<"commercialCommissionRules">;
  sellerId?: Id<"operators">;
  sellerName?: string;
  saleMonth?: string;
  costMissing?: boolean;
  lossMissing?: boolean;
};
type Values = ReturnType<typeof empty>;
const empty = () => ({
  confirmed: 0,
  discounts: 0,
  returns: 0,
  adjustment: 0,
  fee: 0,
  variable: 0,
  packaging: 0,
  losses: 0,
  fixed: 0,
  commissions: 0,
  quantityMilli: 0,
  missing: 0,
});
const revenue = (row: Values) =>
  row.confirmed - row.discounts - row.returns + row.adjustment;
const finish = (row: Values) => {
  const net = revenue(row);
  const margin =
    net - row.variable - row.losses - row.fixed - row.commissions - row.fee;
  return { ...row, net, margin, profit: row.missing ? null : margin };
};
const keys = Object.keys(empty()) as (keyof Values)[];
const mapRow = <K>(map: Map<K, Values>, key: K) => {
  const row = map.get(key) ?? empty();
  map.set(key, row);
  return row;
};
function record(row: Values, fact: Fact) {
  for (const key of [
    "confirmed",
    "discounts",
    "returns",
    "adjustment",
    "fee",
    "variable",
    "packaging",
    "losses",
    "quantityMilli",
  ] as const)
    row[key] += fact[key] ?? 0;
  row.commissions += fact.legacyCommission ?? 0;
  row.missing += Number(Boolean(fact.costMissing || fact.lossMissing));
}
const limit = 2000;
function bounded<T>(rows: T[]) {
  if (rows.length > limit)
    throw new ConvexError(
      "Volume mensal acima do limite desta consulta. Solicite a consolidação da unidade.",
    );
  return rows;
}
function range(value: Interval) {
  if (
    !validDay(value.from) ||
    !validDay(value.to) ||
    value.to < value.from ||
    dayAt(value.to) - dayAt(value.from) > 92 * dayMs
  )
    throw new ConvexError("Informe um intervalo de até 93 dias.");
  return { from: dayAt(value.from), to: dayAt(value.to) + dayMs };
}
async function authorize(ctx: QueryCtx, credential: string, unit: string) {
  if (!unitKeys.some((key) => key === unit))
    throw new ConvexError("Selecione uma unidade.");
  return requireManagerSession(ctx, credential, unit);
}
async function unitsFor(ctx: QueryCtx, credential: string, unit: string) {
  if (unit !== "all") {
    await authorize(ctx, credential, unit);
    return [unit];
  }
  const dono = await authorize(ctx, credential, "matriz");
  if (!isOwnerRole(dono.role))
    throw new ConvexError("O consolidado é exclusivo do Dono.");
  await authorize(ctx, credential, "filial-1");
  return [...unitKeys];
}

function snapshotKey(row: Doc<"saleConfirmations">) {
  return row.pedidoId
    ? `presencial:${row.pedidoId}`
    : `catalog:${row.catalogRequestId}`;
}
async function savedOrder(
  ctx: QueryCtx,
  unit: string,
  order: Doc<"accountingEntries">["order"],
) {
  return order.kind === "catalog"
    ? ctx.db
        .query("saleConfirmations")
        .withIndex("by_catalog_order", (q) =>
          q.eq("unit", unit).eq("catalogRequestId", order.requestId),
        )
        .unique()
    : ctx.db
        .query("saleConfirmations")
        .withIndex("by_order", (q) =>
          q.eq("unit", unit).eq("pedidoId", order.pedidoId),
        )
        .unique();
}
function saleFacts(sale: Sale, at: number): Fact[] {
  const items = sale.items.map((item) => ({
    at,
    sector: item.sector,
    productId: item.productId,
    quantityMilli: item.quantityMilli,
    confirmed: item.grossCents,
    discounts: item.grossCents - item.netCents,
    variable: item.costCents,
    packaging: item.packagingCents,
    costMissing: item.costCents === undefined,
    sellerId: sale.sellerId,
    sellerName: sale.sellerName,
    ruleId: item.ruleId,
    saleMonth: localDay(at).slice(0, 7),
  }));
  const other =
    sale.confirmedCents -
    sale.items.reduce((sum, item) => sum + item.netCents, 0);
  return other ? [...items, { at, confirmed: other }] : items;
}
function adjustmentFacts(
  entry: Doc<"accountingEntries">,
  original: Doc<"saleConfirmations"> | null,
): Fact[] {
  const sale = original?.results;
  if (entry.sourceKey.startsWith("payment-fee:"))
    return distributeExpense("fee", -entry.deltaCents, entry.fact.at, sale);
  const facts: Fact[] = [];
  for (const line of entry.lines) {
    if (!line.cents) continue;
    const matches = line.key.startsWith("category:")
      ? (sale?.items.filter((item) => item.categoryKey === line.key) ?? [])
      : [];
    const parts = distribute(
      line.cents,
      matches.map((item) => item.netCents),
    );
    const at = entry.fact.at;
    for (const [index, item] of matches.entries()) {
      const amount = parts[index];
      if (!amount) continue;
      facts.push({
        at,
        sector: item.sector,
        productId: item.productId,
        ...(amount < 0 && entry.deltaCents < 0
          ? { returns: -amount }
          : { adjustment: amount }),
        sellerId: sale?.sellerId,
        sellerName: sale?.sellerName,
        ruleId: item.ruleId,
        saleMonth: original ? localDay(original.at).slice(0, 7) : undefined,
      });
    }
    const left = line.cents - parts.reduce((sum, cents) => sum + cents, 0);
    if (left)
      facts.push({
        at,
        ...(left < 0 && entry.deltaCents < 0
          ? { returns: -left }
          : { adjustment: left }),
      });
  }
  return facts;
}
function distributeExpense(
  kind: "fee" | "legacyCommission",
  amount: number,
  at: number,
  sale?: Sale,
): Fact[] {
  const items = sale?.items ?? [];
  const amounts = distribute(
    amount,
    items.map((item) => item.netCents),
  );
  const facts = items.flatMap((item, index) =>
    amounts[index]
      ? [
          {
            at,
            sector: item.sector,
            productId: item.productId,
            [kind]: amounts[index],
          },
        ]
      : [],
  );
  const unallocated = amount - amounts.reduce((sum, cents) => sum + cents, 0);
  return unallocated ? [...facts, { at, [kind]: unallocated }] : facts;
}

async function loadMonth(ctx: QueryCtx, unit: string, month: string) {
  const start = dayAt(`${month}-01`),
    end = dayAt(`${nextMonth(month)}-01`);
  const [
    sales,
    entries,
    movements,
    legacyCommission,
    fixedRows,
    native,
    financial,
  ] = await Promise.all([
    ctx.db
      .query("saleConfirmations")
      .withIndex("by_unit_at", (q) =>
        q.eq("unit", unit).gte("at", start).lt("at", end),
      )
      .take(limit + 1),
    ctx.db
      .query("accountingEntries")
      .withIndex("by_unit_time", (q) =>
        q.eq("unit", unit).gte("fact.at", start).lt("fact.at", end),
      )
      .take(limit + 1),
    ctx.db
      .query("stockMovements")
      .withIndex("by_unit_at", (q) =>
        q.eq("unit", unit).gte("at", start).lt("at", end),
      )
      .filter((q) => q.eq(q.field("kind"), "discard"))
      .take(limit + 1),
    ctx.db
      .query("commissionEntries")
      .withIndex("by_unit_time", (q) =>
        q.eq("unit", unit).gte("fact.at", start).lt("fact.at", end),
      )
      .take(limit + 1),
    ctx.db
      .query("unitFixedCosts")
      .withIndex("by_period", (q) => q.eq("unit", unit).eq("month", month))
      .take(limit + 1),
    ctx.db
      .query("vendas")
      .withIndex("by_unit_data", (q) =>
        q
          .eq("unit", unit)
          .gte("dataVenda", new Date(start).toISOString())
          .lt("dataVenda", new Date(end).toISOString()),
      )
      .take(limit + 1),
    ctx.db
      .query("orderFinancialSales")
      .withIndex("by_unit_fact", (q) =>
        q.eq("unit", unit).gte("fact.at", start).lt("fact.at", end),
      )
      .take(limit + 1),
  ]);
  const facts: Fact[] = [];
  const known = new Set<string>(),
    snapshots = new Map<string, Doc<"saleConfirmations">>();
  for (const sale of bounded(sales)) {
    const key = snapshotKey(sale);
    snapshots.set(key, sale);
    if (sale.results) {
      known.add(key);
      facts.push(...saleFacts(sale.results, sale.at));
    }
  }
  for (const entry of bounded(entries)) {
    const key = dispatchKey(entry.order);
    if (entry.kind === "sale") {
      if (known.has(key)) continue;
      known.add(key);
      facts.push({
        at: entry.fact.at,
        confirmed: entry.deltaCents,
        costMissing: true,
      });
    } else {
      const snapshot =
        snapshots.get(key) ?? (await savedOrder(ctx, unit, entry.order));
      if (snapshot) snapshots.set(key, snapshot);
      facts.push(...adjustmentFacts(entry, snapshot));
    }
  }
  for (const sale of bounded(financial)) {
    if (known.has(sale.orderKey)) continue;
    known.add(sale.orderKey);
    facts.push({
      at: sale.fact.at,
      confirmed: sale.totalCents,
      costMissing: true,
    });
  }
  for (const sale of bounded(native)) {
    const key = `presencial:${sale.pedidoId}`;
    if (
      known.has(key) ||
      sale.status !== "paga" ||
      sale.statusEntidade !== "ativo"
    )
      continue;
    known.add(key);
    facts.push({
      at: Date.parse(sale.dataVenda),
      confirmed: Math.round(sale.totalLiquido * 100),
      costMissing: true,
    });
  }
  for (const move of bounded(movements))
    facts.push({
      at: move.at,
      sector: move.commercialSector,
      losses: move.costCents,
      lossMissing: move.costCents === undefined,
    });
  for (const row of bounded(legacyCommission))
    if (row.state === "due" || row.state === "paid") {
      const snapshot =
        snapshots.get(row.orderKey) ?? (await savedOrder(ctx, unit, row.order));
      if (snapshot) snapshots.set(row.orderKey, snapshot);
      facts.push(
        ...distributeExpense(
          "legacyCommission",
          row.amountCents,
          row.fact.at,
          snapshot?.results,
        ),
      );
    }
  const costs = new Map<string, Doc<"unitFixedCosts">>();
  for (const row of bounded(fixedRows)) costs.set(row.key, row);
  return {
    month,
    start,
    end,
    facts,
    fixed: [...costs.values()].filter((row) => row.active),
  };
}

function commissionGroups(facts: Fact[]) {
  const groups = new Map<string, Fact[]>();
  for (const fact of facts) {
    if (!fact.sellerId || !fact.ruleId) continue;
    const key = `${fact.ruleId}:${fact.sellerId}:${fact.saleMonth}`;
    const rows = groups.get(key) ?? [];
    rows.push(fact);
    groups.set(key, rows);
  }
  return groups;
}
const base = (fact: Fact) =>
  (fact.confirmed ?? 0) -
  (fact.discounts ?? 0) -
  (fact.returns ?? 0) +
  (fact.adjustment ?? 0);
type CommissionSummary = {
  unit: string;
  sellerId: string;
  sellerName: string;
  baseCents: number;
  cents: number;
};

async function aggregate(ctx: QueryCtx, units: string[], value: Interval) {
  const requested = range(value);
  const to = Math.min(requested.to, dayAt(localDay(Date.now())) + dayMs);
  const rows = new Map<string, Values>(
    [...Object.keys(commercialSectorLabels), "unassigned"].map((key) => [
      key,
      empty(),
    ]),
  );
  const products = new Map<string, Values>();
  const bySeller = new Map<string, CommissionSummary>();
  const byUnit = [];
  let missingFixedMonths = 0;
  for (const unit of units) {
    const unitRows = new Map<string, Values>();
    const months = new Map<string, Awaited<ReturnType<typeof loadMonth>>>();
    async function getMonth(month: string) {
      let loaded = months.get(month);
      if (!loaded) {
        loaded = await loadMonth(ctx, unit, month);
        months.set(month, loaded);
      }
      return loaded;
    }
    for (
      let month = value.from.slice(0, 7);
      dayAt(`${month}-01`) < to;
      month = nextMonth(month)
    ) {
      const { start, end, facts, fixed } = await getMonth(month);
      const fromPart = Math.max(start, requested.from),
        untilPart = Math.min(end, to);
      const selected = facts.filter(
        (fact) => fact.at >= fromPart && fact.at < untilPart,
      );
      const monthly = new Map<string, Values>();
      const productMonthly = new Map<string, Values>();
      const productSectors = new Map<string, string>();
      const add = (sector: string, operation: (row: Values) => void) => {
        operation(mapRow(rows, sector));
        operation(mapRow(unitRows, sector));
      };
      for (const fact of facts) {
        const sector = fact.sector ?? "unassigned";
        record(mapRow(monthly, sector), fact);
        if (fact.productId) {
          productSectors.set(fact.productId, sector);
          record(mapRow(productMonthly, fact.productId), fact);
        }
      }
      for (const fact of selected) {
        add(fact.sector ?? "unassigned", (row) => record(row, fact));
        if (fact.productId) record(mapRow(products, fact.productId), fact);
      }
      if (!fixed.length) {
        missingFixedMonths++;
        const active = new Set(
          selected.map((fact) => fact.sector ?? "unassigned"),
        );
        if (!active.size) active.add("unassigned");
        for (const sector of active)
          add(sector, (row) => {
            row.missing++;
          });
      }
      const amount = fixed.reduce((sum, row) => sum + row.monthlyCents, 0);
      const dayPortion = (at: number) =>
        Math.round((amount * (at - start)) / (end - start));
      const totalFixed = dayPortion(untilPart) - dayPortion(fromPart);
      const sectors = [...rows.keys()];
      const weights = sectors.map((sector) =>
        Math.max(0, revenue(monthly.get(sector) ?? empty())),
      );
      if (!weights.some(Boolean)) weights[sectors.indexOf("unassigned")] = 1;
      const allocations = distribute(totalFixed, weights);
      for (const [i, sector] of sectors.entries()) {
        add(sector, (row) => {
          row.fixed += allocations[i];
        });
        const sectorProducts = [...productMonthly].filter(
          ([key]) => productSectors.get(key) === sector,
        );
        const productWeights = sectorProducts.map(([, row]) =>
          Math.max(0, revenue(row)),
        );
        const productFixed = distribute(allocations[i], productWeights);
        const sectorLosses = selected.filter(
          (f) =>
            (f.sector ?? "unassigned") === sector &&
            (f.losses !== undefined || f.lossMissing),
        );
        const productLosses = distribute(
          sectorLosses.reduce((n, fact) => n + (fact.losses ?? 0), 0),
          productWeights,
        );
        sectorProducts.forEach(([key], index) => {
          const row = mapRow(products, key);
          row.fixed += productFixed[index];
          row.losses += productLosses[index];
          if (sectorLosses.some((fact) => fact.lossMissing)) row.missing++;
        });
      }
      for (const [key, group] of commissionGroups(facts)) {
        const first = group[0];
        const rule = first.ruleId && (await ctx.db.get(first.ruleId));
        if (!rule || !first.sellerId) continue;
        const inWindow = group.filter(
          (row) => row.at >= fromPart && row.at < untilPart,
        );
        if (!inWindow.length) continue;
        const baseline =
          first.saleMonth && first.saleMonth !== month && rule.goalCents
            ? (commissionGroups((await getMonth(first.saleMonth)).facts).get(
                key,
              ) ?? [])
            : group;
        const eligible =
          baseline.reduce((sum, fact) => sum + base(fact), 0) >=
            rule.goalCents || rule.goalCents === 0;
        let eligibleBase = 0,
          cents = 0,
          accumulated = 0;
        for (const fact of group.sort((a, b) => a.at - b.at)) {
          const previous = accumulated;
          accumulated += base(fact);
          if (!inWindow.includes(fact)) continue;
          const delta = eligible
            ? Math.round((accumulated * rule.bps) / 10000) -
              Math.round((previous * rule.bps) / 10000)
            : 0;
          eligibleBase += base(fact);
          cents += delta;
          add(fact.sector ?? "unassigned", (row) => {
            row.commissions += delta;
          });
          if (fact.productId)
            mapRow(products, fact.productId).commissions += delta;
        }
        const sellerKey = `${unit}:${first.sellerId}`;
        const seller = bySeller.get(sellerKey) ?? {
          unit,
          sellerId: first.sellerId,
          sellerName: first.sellerName ?? "Colaborador",
          baseCents: 0,
          cents: 0,
        };
        seller.baseCents += eligibleBase;
        seller.cents += cents;
        bySeller.set(sellerKey, seller);
      }
    }
    byUnit.push({ unit, total: finish(sumRows(unitRows.values())) });
  }
  const total = sumRows(rows.values());
  return {
    total: finish(total),
    rows: [...rows].map(([sector, row]) => ({ sector, ...finish(row) })),
    units: byUnit,
    partial: dayAt(value.to) >= dayAt(localDay(Date.now())),
    missingFixedMonths,
    commissions: [...bySeller.values()],
    products: [...products].map(([productId, row]) => ({
      productId,
      ...finish(row),
    })),
  };
}
function sumRows(values: Iterable<Values>) {
  const total = empty();
  for (const row of values) for (const key of keys) total[key] += row[key];
  return total;
}
export const report = query({
  args: { ...scope, current: interval, previous: v.optional(interval) },
  handler: async (ctx, { credential, unit, current, previous }) => {
    const units = await unitsFor(ctx, credential, unit);
    const bounds = range(current);
    const automatic = {
      from: localDay(bounds.from - (bounds.to - bounds.from)),
      to: localDay(bounds.from - dayMs),
    };
    const [selected, compared] = await Promise.all([
      aggregate(ctx, units, current),
      aggregate(ctx, units, previous ?? automatic),
    ]);
    return {
      current: selected,
      previous: compared,
      previousPeriod: previous ?? automatic,
    };
  },
});
export const margins = query({
  args: { ...scope, month: v.string() },
  handler: async (ctx, { credential, unit, month }) => {
    await authorize(ctx, credential, unit);
    if (!validMonth(month)) throw new ConvexError("Informe um mês válido.");
    const lastDay = localDay(dayAt(`${nextMonth(month)}-01`) - dayMs);
    const [period, policy] = await Promise.all([
      aggregate(ctx, [unit], { from: `${month}-01`, to: lastDay }),
      ctx.db
        .query("unitMarginPolicies")
        .withIndex("by_unit", (q) => q.eq("unit", unit))
        .unique(),
    ]);
    return {
      minimumBps: policy?.minimumBps ?? null,
      items: period.products
        .filter((row) => row.quantityMilli > 0)
        .map((row) => ({
          productId: row.productId,
          unitCents:
            row.missing || period.missingFixedMonths
              ? null
              : Math.round(
                  ((row.variable +
                    row.losses +
                    row.fixed +
                    row.fee +
                    row.commissions) *
                    1000) /
                    row.quantityMilli,
                ),
        })),
    };
  },
});
export const statement = query({
  args: { ...scope, month: v.string() },
  handler: async (ctx, { credential, unit, month }) => {
    await authorize(ctx, credential, unit);
    if (!validMonth(month)) throw new ConvexError("Informe um mês válido.");
    const lastDay = localDay(dayAt(`${nextMonth(month)}-01`) - dayMs);
    const result = await aggregate(ctx, [unit], {
      from: `${month}-01`,
      to: lastDay,
    });
    return { partial: result.partial, rows: result.commissions };
  },
});
export const settings = query({
  args: { ...scope, month: v.string() },
  handler: async (ctx, { credential, unit, month }) => {
    await authorize(ctx, credential, unit);
    if (!validMonth(month)) throw new ConvexError("Informe um mês válido.");
    const [rows, margin, people] = await Promise.all([
      ctx.db
        .query("unitFixedCosts")
        .withIndex("by_period", (q) => q.eq("unit", unit).eq("month", month))
        .take(limit + 1),
      ctx.db
        .query("unitMarginPolicies")
        .withIndex("by_unit", (q) => q.eq("unit", unit))
        .unique(),
      ctx.db.query("operators").collect(),
    ]);
    const fixed = new Map<string, Doc<"unitFixedCosts">>();
    for (const row of bounded(rows)) fixed.set(row.key, row);
    const operators = people
      .filter(
        (row) =>
          row.active && (row.units.includes(unit) || row.units.includes("*")),
      )
      .map((row) => ({ id: row._id, name: row.name }));
    const targets = [
      ...Object.keys(commercialSectorLabels).map((key) => `sector:${key}`),
      ...operators.map((row) => `operator:${row.id}`),
    ];
    const rules = (
      await Promise.all(
        targets.map((key) =>
          ctx.db
            .query("commercialCommissionRules")
            .withIndex("by_target", (q) => q.eq("unit", unit).eq("key", key))
            .order("desc")
            .first(),
        ),
      )
    ).filter((rule) => rule !== null);
    return {
      fixed: [...fixed.values()],
      margin: margin?.minimumBps ?? null,
      operators,
      rules,
    };
  },
});
function integer(value: number, max = 1_000_000_000) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}
export const saveFixed = mutation({
  args: {
    ...scope,
    month: v.string(),
    key: v.string(),
    ...fixedCostFields,
    active: v.boolean(),
    expectedVersion: v.number(),
  },
  handler: async (
    ctx,
    {
      credential,
      unit,
      month,
      key,
      label,
      category,
      monthlyCents,
      active,
      expectedVersion,
    },
  ) => {
    const actor = await authorize(ctx, credential, unit);
    if (
      !validMonth(month) ||
      !/^[\w-]{2,64}$/.test(key) ||
      label.trim().length < 2 ||
      label.length > 100 ||
      category.trim().length < 2 ||
      category.length > 60 ||
      !integer(monthlyCents)
    )
      throw new ConvexError(
        "Confira a descrição, a categoria e o valor do custo fixo.",
      );
    const prior = await ctx.db
      .query("unitFixedCosts")
      .withIndex("by_period", (q) =>
        q.eq("unit", unit).eq("month", month).eq("key", key),
      )
      .order("desc")
      .first();
    if ((prior?.version ?? 0) !== expectedVersion)
      throw new ConvexError("O custo foi atualizado. Revise os dados.");
    await ctx.db.insert("unitFixedCosts", {
      unit,
      month,
      key,
      label: label.trim(),
      category: category.trim(),
      monthlyCents,
      active,
      version: expectedVersion + 1,
      fact: actorFact(actor),
    });
  },
});
export const setMargin = mutation({
  args: { ...scope, minimumBps: v.number() },
  handler: async (ctx, { credential, unit, minimumBps }) => {
    const actor = await authorize(ctx, credential, unit);
    if (!integer(minimumBps, 10000))
      throw new ConvexError("Informe uma margem de 0 a 100%.");
    const row = await ctx.db
      .query("unitMarginPolicies")
      .withIndex("by_unit", (q) => q.eq("unit", unit))
      .unique();
    const values = { minimumBps, fact: actorFact(actor) };
    if (row) await ctx.db.patch(row._id, values);
    else await ctx.db.insert("unitMarginPolicies", { unit, ...values });
  },
});
export const saveRule = mutation({
  args: {
    ...scope,
    target: commissionTarget,
    starts: v.string(),
    bps: v.number(),
    goalCents: v.number(),
    expectedVersion: v.number(),
  },
  handler: async (
    ctx,
    { credential, unit, target, starts, bps, goalCents, expectedVersion },
  ) => {
    const actor = await authorize(ctx, credential, unit);
    if (
      !validDay(starts) ||
      starts < localDay(Date.now()) ||
      !integer(bps, 10000) ||
      !integer(goalCents)
    )
      throw new ConvexError(
        "Confira percentual, meta e vigência a partir de hoje.",
      );
    if (target.kind === "operator") {
      const person = await ctx.db.get(target.operatorId);
      if (
        !person?.active ||
        !person.units.some((key) => key === unit || key === "*")
      )
        throw new ConvexError("Colaborador indisponível nesta unidade.");
    }
    const key = commissionKey(target);
    const prior = await ctx.db
      .query("commercialCommissionRules")
      .withIndex("by_target", (q) => q.eq("unit", unit).eq("key", key))
      .order("desc")
      .first();
    if (
      (prior?.version ?? 0) !== expectedVersion ||
      (prior && starts < prior.starts)
    )
      throw new ConvexError("A regra mudou. Revise a vigência atual.");
    await ctx.db.insert("commercialCommissionRules", {
      unit,
      target,
      key,
      starts,
      bps,
      goalCents,
      version: expectedVersion + 1,
      fact: actorFact(actor),
    });
  },
});
