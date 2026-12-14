import { ConvexError, v } from "convex/values";
import {
  makeFunctionReference,
  paginationOptsValidator,
  paginationResultValidator,
  type DefaultFunctionArgs,
  type PaginationOptions,
} from "convex/server";
import { internalQuery, query, type QueryCtx } from "../_generated/server";
import { hasOperationalRole } from "../auth/rolePermissions";
import { canSeparate } from "./fulfillment";
import {
  chatActor,
  chatIdentity,
  existingChatThread,
} from "../chat/nativeAccess";
import { cardOrderKey, customerSource } from "./orderCardHelpers";
import { threadView } from "../chat/native";
import type { BasketOrder } from "./basketContracts";
import { filteredQueuePage, type FilteredPage } from "./filteredQueuePage";
import {
  stageConversation,
  stageConversationSelection,
  type StageConversation,
  type StageConversationSelection,
} from "./stageConversationsContracts";

type Scope = { credential: string; unit: string };
type Args = Scope & {
  selection: StageConversationSelection;
  paginationOpts: PaginationOptions;
};
type CandidatePage = FilteredPage<Record<string, unknown>>;
const fields = {
  credential: v.string(),
  unit: v.string(),
  selection: stageConversationSelection,
  paginationOpts: paginationOptsValidator,
};
const sourceRef = makeFunctionReference<
  "query",
  Args,
  FilteredPage<StageConversation>
>("operations/stageConversations:sourcePage");
async function nativeStageActor(ctx: QueryCtx, args: Scope) {
  const actor = await chatActor(ctx, { audience: "operator", ...args });
  return actor?.kind === "operator" ? actor : null;
}

function rowOrder(
  ctx: QueryCtx,
  row: Record<string, unknown>,
  kind?: "catalog" | "presencial",
): BasketOrder | null {
  const ref = row.order;
  if (ref && typeof ref === "object" && "kind" in ref) {
    const value = ref as Record<string, unknown>;
    if (value.kind === "catalog" && typeof value.requestId === "string") {
      const id = ctx.db.normalizeId("catalogOrderRequests", value.requestId);
      if (id) return { kind: "catalog", requestId: id };
    }
    if (value.kind === "presencial" && typeof value.pedidoId === "string") {
      const id = ctx.db.normalizeId("pedidos", value.pedidoId);
      if (id) return { kind: "presencial", pedidoId: id };
    }
  }
  if (typeof row.requestId === "string") {
    const id = ctx.db.normalizeId("catalogOrderRequests", row.requestId);
    if (id) return { kind: "catalog", requestId: id };
  }
  const value =
    row.pedidoId ?? (kind === "presencial" ? (row.id ?? row._id) : undefined);
  if (typeof value === "string") {
    const id = ctx.db.normalizeId("pedidos", value);
    if (id) return { kind: "presencial", pedidoId: id };
  }
  return null;
}
async function nativeQueue(
  ctx: QueryCtx,
  path: string,
  args: DefaultFunctionArgs,
): Promise<CandidatePage> {
  return ctx.runQuery(
    makeFunctionReference<"query", DefaultFunctionArgs, CandidatePage>(path),
    args,
  );
}
function phases(selection: StageConversationSelection) {
  if (selection.kind === "journey") return 2;
  if (selection.kind !== "dispatch") return 1;
  if (selection.view === "ready") return 2;
  return selection.view === "assigned" && selection.mode === "atendimento"
    ? 3
    : 1;
}
function decodeCursor(args: Args) {
  if (!args.paginationOpts.cursor)
    return { phase: 0, cursor: null as string | null };
  try {
    const value = JSON.parse(args.paginationOpts.cursor) as {
      scope?: unknown;
      phase?: unknown;
      cursor?: unknown;
    };
    if (
      value.scope !== JSON.stringify([args.unit, args.selection]) ||
      !Number.isSafeInteger(value.phase) ||
      typeof value.phase !== "number" ||
      value.phase < 0 ||
      value.phase >= phases(args.selection) ||
      (value.cursor !== null && typeof value.cursor !== "string")
    )
      throw new Error("cursor");
    return { phase: value.phase, cursor: value.cursor as string | null };
  } catch {
    throw new ConvexError("tracking_invalid_pagination");
  }
}
function encodeCursor(args: Args, phase: number, cursor: string | null) {
  return JSON.stringify({
    scope: JSON.stringify([args.unit, args.selection]),
    phase,
    cursor,
  });
}
async function candidates(
  ctx: QueryCtx,
  args: Args,
  phase: number,
  options: PaginationOptions,
): Promise<{ data: CandidatePage; kind?: "catalog" | "presencial" }> {
  const { selection, credential, unit } = args;
  const scope = { credential, unit, paginationOpts: options };
  switch (selection.kind) {
    case "encomendas":
      return {
        data: await nativeQueue(ctx, "encomendas/orders:list", {
          ...scope,
          period: selection.period,
          stage: selection.stage,
        }),
        kind: "presencial",
      };
    case "journey":
      return {
        data: await nativeQueue(ctx, "operations/dispatch:journey", {
          ...scope,
          mode: "atendimento",
          stage: selection.view,
          ...(selection.view === "settlement" ? { includeReturns: true } : {}),
          origin: phase === 0 ? "catalog" : "pdv",
        }),
      };
    case "catalog":
      if (unit !== "matriz")
        return { data: { page: [], isDone: true, continueCursor: "" } };
      return {
        data: await nativeQueue(
          ctx,
          selection.view === "received"
            ? "catalog/tracking:operatorQueue"
            : "catalog/tracking:operatorOverview",
          {
            ...scope,
            mode: "atendimento",
            ...(selection.view === "received" ? {} : { view: selection.view }),
          },
        ),
        kind: "catalog",
      };
    case "sector":
      if (unit !== "matriz")
        return { data: { page: [], isDone: true, continueCursor: "" } };
      return {
        data: await nativeQueue(ctx, "catalog/operationalOverview:page", {
          ...scope,
          mode: "atendimento",
          sector: selection.sector,
        }),
        kind: "catalog",
      };
    case "presencial":
      return {
        data: await nativeQueue(ctx, "venda/presencial:list", {
          ...scope,
          view: selection.view,
          ...(selection.section ? { section: selection.section } : {}),
        }),
        kind: "presencial",
      };
    case "dispatch": {
      const readySource =
        selection.view === "ready" ||
        (selection.view === "assigned" &&
          selection.mode === "atendimento" &&
          phase < 2);
      return {
        data: await nativeQueue(
          ctx,
          readySource
            ? "operations/dispatch:ready"
            : "operations/dispatch:list",
          {
            ...scope,
            mode: selection.mode,
            ...(readySource
              ? { origin: phase === 0 ? "catalog" : "pdv" }
              : { state: selection.view }),
            ...(selection.filters ? { filters: selection.filters } : {}),
          },
        ),
      };
    }
    case "finance":
      return {
        data: await nativeQueue(ctx, "operations/finance:queue", {
          ...scope,
          mode: selection.mode,
          view: selection.view,
          ...(selection.filters ? { filters: selection.filters } : {}),
        }),
      };
    case "basket":
      return { data: { page: [], isDone: true, continueCursor: "" } };
    case "production":
      if (selection.origin === "catalog" && unit !== "matriz")
        return { data: { page: [], isDone: true, continueCursor: "" } };
      return {
        data: await nativeQueue(
          ctx,
          selection.origin === "catalog"
            ? "catalog/preparation:queue"
            : "venda/presencialPreparation:queue",
          {
            ...scope,
            sector: selection.sector,
            ...(selection.origin === "catalog"
              ? {
                  mode:
                    selection.sector === "cozinha" ? "producao" : "atendimento",
                }
              : {}),
          },
        ),
        kind: selection.origin,
      };
    case "conference": {
      const actor = await nativeStageActor(ctx, args);
      if (!actor || !(await canSeparate(ctx, actor.operator, unit)))
        throw new ConvexError("client_forbidden");
      // Same predicate as the conference queue, with a native cursor instead of its 200-record screen cap.
      const result = await ctx.db
        .query("orderConferences")
        .withIndex("by_unit", (q) => q.eq("unit", unit))
        .order("desc")
        .paginate(options);
      const rows: Record<string, unknown>[] = [];
      for (const row of result.page) {
        const detail = await ctx.runQuery(
          makeFunctionReference<
            "query",
            Scope & { order: BasketOrder },
            { cancelled: boolean; changed: boolean; state: string } | null
          >("operations/fulfillment:detail"),
          { credential, unit, order: row.order },
        );
        if (
          detail &&
          (selection.history ||
            (!detail.cancelled &&
              (detail.changed ||
                ["pending", "claimed"].includes(detail.state))))
        )
          rows.push({ order: row.order });
      }
      return { data: { ...result, page: rows } };
    }
    case "legacyCaixa": {
      const actor = await nativeStageActor(ctx, args);
      if (
        !actor ||
        !hasOperationalRole(actor.operator, ["gerente", "caixa"], unit)
      )
        throw new ConvexError("client_forbidden");
      const result = await ctx.db
        .query("pedidos")
        .withIndex("by_unit_status", (q) =>
          q.eq("unit", unit).eq("status", "entregue"),
        )
        .order("asc")
        .paginate(options);
      return {
        data: {
          ...result,
          page: result.page.filter(
            (row) => unit !== "matriz" || !row.presencialComandaId,
          ),
        },
        kind: "presencial",
      };
    }
  }
}

export const available = query({
  args: { credential: v.string(), unit: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => Boolean(await nativeStageActor(ctx, args)),
});

/** Every source page reuses the authorized queue and then applies the per-order chat boundary. */
export const sourcePage = internalQuery({
  args: fields,
  returns: paginationResultValidator(stageConversation),
  handler: async (ctx, args): Promise<FilteredPage<StageConversation>> => {
    if (!(await nativeStageActor(ctx, args)))
      return { page: [], isDone: true, continueCursor: "" };
    const { phase, cursor } = decodeCursor(args);
    const { data, kind } = await candidates(ctx, args, phase, {
      ...args.paginationOpts,
      cursor,
    });
    const page: StageConversation[] = [];
    const seen = new Set<string>();
    for (const row of data.page) {
      const order = rowOrder(ctx, row, kind);
      if (!order || seen.has(cardOrderKey(order))) continue;
      seen.add(cardOrderKey(order));
      const permitted = await chatIdentity(
        ctx,
        { audience: "operator", credential: args.credential, unit: args.unit },
        { kind: "order", order },
      );
      if (!permitted) continue;
      const source = await customerSource(ctx, args.unit, order);
      if (!source?.name.trim()) continue;
      const contact = await existingChatThread(ctx, permitted.identity);
      const view = contact
        ? await threadView(ctx, permitted.actor, contact)
        : null;
      page.push({
        order,
        name: source.name,
        recipientKey: String(permitted.identity.contextId),
        target: permitted.identity.target,
        threadId: contact?._id ?? null,
        protocol: source.protocol,
        ...(source.submittedAt === undefined
          ? {}
          : { submittedAt: source.submittedAt }),
        status: contact && contact.lastSeq > 0 ? contact.status : null,
        unreadCount: view?.unreadCount ?? 0,
      });
    }
    const nextPhase = data.isDone && phase + 1 < phases(args.selection);
    return {
      page,
      isDone: data.isDone && !nextPhase,
      continueCursor: nextPhase
        ? encodeCursor(args, phase + 1, null)
        : data.isDone
          ? ""
          : encodeCursor(args, phase, data.continueCursor),
    };
  },
});
export const page = query({
  args: fields,
  returns: paginationResultValidator(stageConversation),
  handler: async (ctx, args): Promise<FilteredPage<StageConversation>> =>
    filteredQueuePage(args.paginationOpts, (paginationOpts) =>
      ctx.runQuery(sourceRef, { ...args, paginationOpts }),
    ),
});
