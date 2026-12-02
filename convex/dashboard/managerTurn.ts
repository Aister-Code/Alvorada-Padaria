import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";
import { commercialSectorLabels } from "../catalog/productReviewContracts";
import {
  deliveryPeriod,
  storeDay,
} from "../operations/deliveryFilterContracts";
import { equipmentPrintSummary } from "../operations/equipmentWorkspace";
import { pendingRefunds } from "../operations/refundModel";
import { confirmedSalesTotals } from "./managerSales";
import { stockControl } from "../stock/ledger";

const scope = { credential: v.string(), unit: v.string() };
type Scope = { credential: string; unit: string };
const limit = 100;
const localClock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: CATALOG_STORE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

async function manager(
  ctx: QueryCtx | MutationCtx,
  { credential, unit }: Scope,
) {
  const session = await resolveOperatorSession(ctx, credential);
  if (
    !session ||
    session.session.delegation ||
    !isManagerRole(session.operator.role) ||
    !unit ||
    unit === "*" ||
    (!session.units.includes(unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}

export const overview = query({
  args: { ...scope, refreshMinute: v.number() },
  handler: async (ctx, args) => {
    await manager(ctx, args);
    const { unit } = args;
    const now = Date.now();
    const today = storeDay(now);
    const [
      open,
      closing,
      cancellations,
      refunds,
      print,
      terminals,
      taskBuckets,
      inventory,
      negativeStock,
      pendingInventory,
    ] = await Promise.all([
      ctx.db
        .query("cashShifts")
        .withIndex("by_status", (q) => q.eq("unit", unit).eq("status", "open"))
        .order("desc")
        .first(),
      ctx.db
        .query("cashShifts")
        .withIndex("by_status", (q) =>
          q.eq("unit", unit).eq("status", "closing"),
        )
        .take(limit + 1),
      unit === "matriz"
        ? ctx.db
            .query("orderChanges")
            .withIndex("by_state", (q) =>
              q.eq("unit", unit).eq("state", "pending"),
            )
            .filter((q) => q.eq(q.field("cancelAll"), true))
            .take(limit + 1)
        : [],
      unit === "matriz" ? pendingRefunds(ctx, unit) : [],
      equipmentPrintSummary(ctx, unit),
      ctx.db
        .query("paymentTerminals")
        .withIndex("by_unit", (q) => q.eq("unit", unit))
        .filter((q) => q.neq(q.field("issue"), undefined))
        .take(limit + 1),
      Promise.all(
        (["pendente", "em_andamento", "atrasada"] as const).map((status) =>
          ctx.db
            .query("tarefasAgenda")
            .withIndex("by_unit_status_data", (q) =>
              q
                .eq("unit", unit)
                .eq("status", status)
                .lte("dataReferencia", today),
            )
            .filter((q) => q.neq(q.field("scheduleContext"), undefined))
            .take(limit + 1),
        ),
      ),
      stockControl(ctx, unit),
      ctx.db.query("stockBalances").withIndex("by_unit_balance", (q) =>
        q.eq("unit", unit).lt("quantityMilli", 0)).take(limit + 1),
      ctx.db.query("stockInventories").withIndex("by_unit_state", (q) =>
        q.eq("unit", unit).eq("state", "pending")).first(),
    ]);
    const shift = open ?? closing.at(-1);
    const start =
      shift?.opened.at ??
      deliveryPeriod({ from: today, through: today })!.start;
    const sales = await confirmedSalesTotals(ctx, unit, {
      start,
      end: now + 1,
    });
    const hour = localClock.format(now);
    const tasks = taskBuckets
      .flatMap((rows) => rows.slice(0, limit))
      .filter(
        (task) =>
          task.status === "atrasada" ||
          task.dataReferencia < today ||
          Boolean(task.horario && task.horario < hour),
      );
    return {
      start,
      hasOpenShift: Boolean(shift),
      sales: {
        cents: sales.soldCents,
        count: sales.count,
        limited: sales.limited,
      },
      cash: {
        count: closing
          .slice(0, limit)
          .filter(
            (row) => row.differenceReview && !row.differenceReview.approved,
          ).length,
        limited: closing.length > limit,
      },
      cancellations: {
        count: Math.min(limit, cancellations.length),
        limited: cancellations.length > limit,
      },
      refunds: { count: refunds.length, limited: false },
      stock: {
        active: inventory?.openedAt !== undefined,
        negative: { count: Math.min(negativeStock.length, limit), limited: negativeStock.length > limit },
        pendingInventory: Boolean(pendingInventory),
      },
      schedule: {
        count: tasks.length,
        limited: taskBuckets.some((rows) => rows.length > limit),
      },
      equipment: {
        terminalIssues: Math.min(limit, terminals.length),
        limited: terminals.length > limit || print.atLeast,
        printOffline:
          print.station.enabled &&
          (!print.station.online || !print.station.ready),
        printPending: print.pendingJobs,
      },
    };
  },
});

const defaults = Object.entries(commercialSectorLabels).map(
  ([key, label], position) => ({
    key,
    label,
    position,
    active: true,
    version: 0,
  }),
);

export const sectors = query({
  args: scope,
  handler: async (ctx, args) => {
    await manager(ctx, args);
    const saved = await ctx.db
      .query("commercialSectorCells")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .take(limit);
    const configured = new Map(defaults.map((row) => [row.key, row]));
    for (const { key, label, position, active, version } of saved)
      configured.set(key, { key, label, position, active, version });
    return [...configured.values()].sort(
      (a, b) => a.position - b.position || a.key.localeCompare(b.key),
    );
  },
});

export const saveSector = mutation({
  args: {
    ...scope,
    key: v.string(),
    label: v.string(),
    position: v.number(),
    active: v.boolean(),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const operator = await manager(ctx, args);
    const { unit, key, position, active, expectedVersion } = args;
    const label = args.label.trim();
    if (
      !/^[a-z][a-z0-9_-]{1,39}$/.test(key) ||
      !label ||
      label.length > 60 ||
      !Number.isInteger(position) ||
      position < 0 ||
      position >= limit
    )
      throw new ConvexError("invalid_sector_cell");
    const row = await ctx.db
      .query("commercialSectorCells")
      .withIndex("by_unit", (q) => q.eq("unit", unit).eq("key", key))
      .unique();
    if ((row?.version ?? 0) !== expectedVersion)
      throw new ConvexError("sector_cell_changed");
    if (
      !row &&
      (
        await ctx.db
          .query("commercialSectorCells")
          .withIndex("by_unit", (q) => q.eq("unit", unit))
          .take(limit)
      ).length === limit
    )
      throw new ConvexError("invalid_sector_cell");
    const changes = {
      label,
      position,
      active,
      version: expectedVersion + 1,
      updated: {
        at: Date.now(),
        actor: {
          operatorId: operator._id,
          name: operator.name,
          role: operator.role,
        },
      },
    };
    if (row) await ctx.db.patch(row._id, changes);
    else
      await ctx.db.insert("commercialSectorCells", { unit, key, ...changes });
  },
});
