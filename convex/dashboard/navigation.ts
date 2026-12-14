import { ConvexError, v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import { query } from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { canReadOperationalOrder } from "../operations/orderCardHelpers";
import { assignedOrderSector } from "../venda/presencialClassification";
import {
  orderNoticeToken,
  type QueueNoticeToken,
} from "../operations/queueNoticeModel";
import type {
  FunctionArgs,
  FunctionReturnType,
  ApiFromModules,
} from "convex/server";
import type * as Agenda from "../agenda/operational";

const scope = { credential: v.string(), unit: v.string() };
const budget = 500;
type AgendaApi = ApiFromModules<{ agenda: typeof Agenda }>["agenda"]["list"];
const agendaList = makeFunctionReference<
  "query",
  FunctionArgs<AgendaApi>,
  FunctionReturnType<AgendaApi>
>("agenda/operational:list");

/** Metadata only. Every row must pass the same native order visibility check. */
export const orders = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await resolveOperatorSession(ctx, args.credential);
    if (!actor) throw new ConvexError("client_unauthenticated");
    if (
      !args.unit ||
      args.unit === "*" ||
      (!actor.units.includes(args.unit) && !actor.units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    const native = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_data", (q) => q.eq("unit", args.unit))
      .order("desc")
      .take(budget + 1);
    const catalog =
      args.unit === "matriz"
        ? await ctx.db
            .query("catalogOrderRequests")
            .withIndex("by_unit_status_time", (q) => q.eq("unit", "matriz"))
            .order("desc")
            .take(budget + 1)
        : [];
    const tokens: QueueNoticeToken[] = [];
    for (const row of native.slice(0, budget)) {
      if (
        row.statusEntidade === "cancelado" ||
        row.status === "cancelado" ||
        row.adjustmentCancelled ||
        !assignedOrderSector(row)
      )
        continue;
      const order = { kind: "presencial" as const, pedidoId: row._id };
      if (await canReadOperationalOrder(ctx, { ...args, order }))
        tokens.push(await orderNoticeToken(ctx, args.unit, order));
    }
    for (const row of catalog.slice(0, budget)) {
      if (row.cancelled) continue;
      const order = { kind: "catalog" as const, requestId: row._id };
      if (await canReadOperationalOrder(ctx, { ...args, order }))
        tokens.push(await orderNoticeToken(ctx, args.unit, order));
    }
    const distinct = [
      ...new Map(tokens.map((token) => [token.key, token])).values(),
    ];
    return {
      total: distinct.length,
      tokens: distinct,
      limited: native.length > budget || catalog.length > budget,
    };
  },
});

/** Walk the authorized agenda pages: a page length is never the module total. */
export const agenda = query({
  args: {
    ...scope,
    from: v.string(),
    to: v.string(),
    scope: v.union(v.literal("own"), v.literal("unit")),
  },
  handler: async (ctx, args) => {
    let cursor: string | null = null;
    const tokens = new Map<string, QueueNoticeToken>();
    let scanned = 0;
    for (;;) {
      const page: FunctionReturnType<AgendaApi> = await ctx.runQuery(
        agendaList,
        {
          ...args,
          paginationOpts: { cursor, numItems: 50 },
        },
      );
      for (const task of page.page) {
        if (task.status === "concluida" || task.status === "cancelada")
          continue;
        const key = `agenda:${task._id}`;
        tokens.set(key, {
          key,
          revision: JSON.stringify([
            task.version,
            task.atualizadaEm,
            task.status,
          ]),
        });
      }
      scanned += page.page.length;
      if (page.isDone)
        return {
          total: tokens.size,
          tokens: [...tokens.values()],
          limited: false,
        };
      if (scanned >= budget)
        return {
          total: tokens.size,
          tokens: [...tokens.values()],
          limited: true,
        };
      if (!page.continueCursor || page.continueCursor === cursor)
        throw new ConvexError("agenda_invalid_pagination");
      cursor = page.continueCursor;
    }
  },
});
