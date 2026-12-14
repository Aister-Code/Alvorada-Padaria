import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import {
  accountKind,
  cashPlanGroup,
  cashPlanGroups,
  defaultAccounts,
  missingCashAccountSuggestions,
  reportStream,
  validateAccount,
  unclassifiedPosition,
  type ReportEntry,
} from "./accountingContracts";
import { originForOrder } from "./accountingHelpers";
import { deliveryPeriod } from "./deliveryFilterContracts";
import { dispatchKey } from "./dispatchContracts";
const scope = { credential: v.string(), unit: v.string() };
async function authorize(
  ctx: QueryCtx | MutationCtx,
  args: { credential: string; unit: string },
  edit = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !["matriz", "filial-1"].includes(args.unit) ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(session.operator, ["gerente", "caixa"], args.unit) ||
    (edit && !isManagerRole(session.operator.role))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
export const accounts = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const rows = await ctx.db.query("financialAccounts").collect();
    return {
      canEdit: isManagerRole(actor.role),
      rows: rows.sort((a, b) => a.code.localeCompare(b.code)),
      initialAvailable: !rows.some((r) => r.defaultKey),
      reconciliationEnabled: false,
    };
  },
});
export const saveAccount = mutation({
  args: {
    ...scope,
    operationId: v.string(),
    action: v.union(v.literal("initialize"), v.literal("initialize_cash_plan"), v.literal("save")),
    id: v.optional(v.id("financialAccounts")),
    expectedVersion: v.optional(v.number()),
    code: v.optional(v.string()),
    name: v.optional(v.string()),
    kind: v.optional(accountKind),
    planGroup: v.optional(cashPlanGroup),
    active: v.optional(v.boolean()),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, true);
    if (!/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("account_invalid");
    const fingerprint = JSON.stringify(
      Object.entries(args)
        .filter(([key]) => key !== "credential" && key !== "operationId")
        .sort(([a], [b]) => a.localeCompare(b)),
    );
    const operation = await ctx.db
      .query("financialAccountOperations")
      .withIndex("by_operation", (q) =>
        q.eq("actorId", actor._id).eq("operationId", args.operationId),
      )
      .unique();
    if (operation) {
      if (operation.fingerprint !== fingerprint)
        throw new ConvexError("account_conflict");
      return { saved: true };
    }
    const fact = {
      at: Date.now(),
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    };
    if ((args.planGroup || args.action === "initialize_cash_plan") && args.unit !== "matriz")
      throw new ConvexError("client_forbidden");
    if (args.action === "initialize_cash_plan") {
      const suggestions = missingCashAccountSuggestions(await ctx.db.query("financialAccounts").collect());
      for (const suggestion of suggestions) {
        const row = { ...suggestion, reservedCodes: [suggestion.code], active: true, version: 1, created: fact, updated: fact };
        const accountId = await ctx.db.insert("financialAccounts", row);
        await ctx.db.insert("financialAccountEvents", {
          accountId, fact, version: 1, before: "null", after: JSON.stringify(row), reason: "Plano sugerido do Caixa · DEC-CATALOGO-659",
        });
      }
    } else if (args.action === "initialize") {
      const existing = await ctx.db.query("financialAccounts").collect();
      if (existing.some((r) => r.defaultKey))
        throw new ConvexError("account_conflict");
      for (const initial of defaultAccounts) {
        if (existing.some((r) => r.reservedCodes.includes(initial.code)))
          throw new ConvexError("account_code_used");
        const after = {
          code: initial.code,
          reservedCodes: [initial.code],
          name: initial.name,
          kind: initial.kind,
          defaultKey: initial.key,
          active: true,
          version: 1,
          created: fact,
          updated: fact,
        };
        const id = await ctx.db.insert("financialAccounts", after);
        await ctx.db.insert("financialAccountEvents", {
          accountId: id,
          fact,
          version: 1,
          before: "null",
          after: JSON.stringify(after),
          reason: "Plano inicial aprovado em DEC-CATALOGO-281",
        });
      }
    } else {
      if (
        !args.code ||
        !args.name ||
        !args.kind ||
        typeof args.active !== "boolean" ||
        !args.reason ||
        args.reason.trim().length < 3 ||
        args.reason.length > 500
      )
        throw new ConvexError("account_invalid");
      const fields = validateAccount(args.code, args.name),
        row = args.id ? await ctx.db.get(args.id) : null;
      if (args.id && (!row || row.version !== args.expectedVersion))
        throw new ConvexError("account_conflict");
      if (row && row.kind !== args.kind)
        throw new ConvexError("account_invalid");
      if (args.planGroup && (cashPlanGroups[args.planGroup].kind !== args.kind ||
          (row?.financialRole || (row?.defaultKey && row.kind === "movement"))))
        throw new ConvexError("account_invalid");
      const existing = await ctx.db.query("financialAccounts").collect();
      if (
        existing.some(
          (r) => r._id !== args.id && r.reservedCodes.includes(fields.code),
        )
      )
        throw new ConvexError("account_code_used");
      const after = {
        ...fields,
        reservedCodes: [
          ...new Set([...(row?.reservedCodes ?? []), fields.code]),
        ],
        kind: args.kind,
        ...(args.planGroup ? { planGroup: args.planGroup } : {}),
        active: args.active,
        version: (row?.version ?? 0) + 1,
        updated: fact,
      };
      const id = row
        ? (await ctx.db.patch(row._id, after), row._id)
        : await ctx.db.insert("financialAccounts", { ...after, created: fact });
      await ctx.db.insert("financialAccountEvents", {
        accountId: id,
        fact,
        version: after.version,
        before: JSON.stringify(row),
        after: JSON.stringify(await ctx.db.get(id)),
        reason: args.reason.trim(),
      });
    }
    await ctx.db.insert("financialAccountOperations", {
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
    });
    return { saved: true };
  },
});
export const accountHistory = query({
  args: {
    ...scope,
    id: v.id("financialAccounts"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return ctx.db
      .query("financialAccountEvents")
      .withIndex("by_account", (q) => q.eq("accountId", args.id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const reportPage = query({
  args: {
    ...scope,
    from: v.string(),
    through: v.string(),
    asOf: v.number(),
    stream: reportStream,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const period = deliveryPeriod({ from: args.from, through: args.through })!;
    if (
      !Number.isSafeInteger(args.asOf) ||
      args.asOf < 0 ||
      args.asOf > Date.now() + 60_000
    )
      throw new ConvexError("account_invalid");
    const end = Math.min(period.end, args.asOf + 1),
      rows: ReportEntry[] = [];
    if (end <= period.start)
      return { page: rows, isDone: true, continueCursor: "" };
    if (args.stream === "entries") {
      const page = await ctx.db
        .query("accountingEntries")
        .withIndex("by_unit_time", (q) =>
          q
            .eq("unit", args.unit)
            .gte("fact.at", period.start)
            .lt("fact.at", end),
        )
        .order("asc")
        .paginate(args.paginationOpts);
      for (const entry of page.page)
        rows.push({
          key: entry._id,
          at: entry.fact.at,
          unit: entry.unit,
          origin: entry.position.origin,
          kind: entry.kind,
          cents: entry.deltaCents,
          lines: entry.lines,
          ...(entry.destinations ? { destinations: entry.destinations } : {}),
          classified: entry.lines.every((l) => l.key !== "unknown" && Boolean(l.account)),
        });
      return { ...page, page: rows };
    }
    if (args.stream === "sales") {
      const page = await ctx.db
        .query("orderFinancialSales")
        .withIndex("by_unit_fact", (q) =>
          q
            .eq("unit", args.unit)
            .gte("fact.at", period.start)
            .lt("fact.at", end),
        )
        .order("asc")
        .paginate(args.paginationOpts);
      for (const sale of page.page) {
        if (
          await ctx.db
            .query("accountingEntries")
            .withIndex("by_source", (q) =>
              q.eq("sourceKey", `sale:${sale._id}`),
            )
            .unique()
        )
          continue;
        const origin = await originForOrder(ctx, sale.order, args.unit);
        rows.push({
          key: sale._id,
          at: sale.fact.at,
          unit: sale.unit,
          origin,
          kind: "sale",
          cents: sale.totalCents,
          lines: unclassifiedPosition(sale.totalCents, origin).lines,
          classified: false,
        });
      }
      return { ...page, page: rows };
    }
    if (args.stream === "adjustments") {
      const page = await ctx.db
        .query("orderFinancialSaleAdjustments")
        .withIndex("by_unit_fact", (q) =>
          q
            .eq("unit", args.unit)
            .gte("fact.at", period.start)
            .lt("fact.at", end),
        )
        .order("asc")
        .paginate(args.paginationOpts);
      for (const adjustment of page.page) {
        if (
          await ctx.db
            .query("accountingEntries")
            .withIndex("by_source", (q) =>
              q.eq("sourceKey", `adjustment:${adjustment._id}`),
            )
            .unique()
        )
          continue;
        const sale = await ctx.db.get(adjustment.saleId);
        if (!sale || sale.unit !== args.unit)
          throw new ConvexError("account_invalid");
        const origin = await originForOrder(ctx, sale.order, args.unit);
        rows.push({
          key: adjustment._id,
          at: adjustment.fact.at,
          unit: adjustment.unit,
          origin,
          kind: "adjustment",
          cents: adjustment.deltaCents,
          lines: unclassifiedPosition(adjustment.deltaCents, origin).lines,
          classified: false,
        });
      }
      return { ...page, page: rows };
    }
    const page = await ctx.db
      .query("vendas")
      .withIndex("by_unit_data", (q) =>
        q
          .eq("unit", args.unit)
          .gte("dataVenda", new Date(period.start).toISOString())
          .lt("dataVenda", new Date(end).toISOString()),
      )
      .order("asc")
      .paginate(args.paginationOpts);
    for (const sale of page.page) {
      if (sale.statusEntidade !== "ativo") continue;
      if (await ctx.db.query("accountingEntries").withIndex("by_source", q => q.eq("sourceKey", `legacy-sale:${sale._id}`)).unique()) continue;
      const linked = await ctx.db
        .query("orderFinancialSales")
        .withIndex("by_order", (q) =>
          q
            .eq("unit", args.unit)
            .eq(
              "orderKey",
              dispatchKey({ kind: "presencial", pedidoId: sale.pedidoId }),
            ),
        )
        .unique();
      if (linked?.legacySaleId === sale._id) continue;
      const origin = await originForOrder(
          ctx,
          {
            kind: "presencial",
            pedidoId: sale.pedidoId,
          },
          args.unit,
        ),
        cents = Math.round(sale.totalLiquido * 100);
      rows.push({
        key: sale._id,
        at: Date.parse(sale.dataVenda),
        unit: sale.unit,
        origin,
        kind: "legacy",
        cents,
        lines: unclassifiedPosition(cents, origin).lines,
        classified: false,
      });
    }
    return { ...page, page: rows };
  },
});
