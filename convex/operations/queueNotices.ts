import { ConvexError, v, type Infer } from "convex/values";
import { makeFunctionReference } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { assignedStations } from "../production/stations";
import { deliveryFilters } from "./deliveryFilterContracts";
import { noticeToken, queueNoticeToken, type QueueNoticeToken } from "./queueNoticeModel";

const scopeFields = {
  credential: v.string(),
  unit: v.string(),
  context: v.union(
    v.literal("delivery"),
    v.literal("dispatch"),
    v.literal("presencial"),
  ),
  mode: v.optional(v.union(v.literal("atendimento"), v.literal("delivery"))),
  filters: v.optional(deliveryFilters),
  section: v.optional(v.union(v.literal("balcao"), v.literal("mesa"))),
};
const scopeValidator = v.object(scopeFields);
export type QueueNoticeScope = Infer<typeof scopeValidator>;
type Ctx = QueryCtx | MutationCtx;
type Actor = NonNullable<
  Awaited<ReturnType<typeof resolveOperatorSession>>
>["operator"];
type QueueEntries = {
  value: string;
  tokens: QueueNoticeToken[];
  available: boolean;
  archive?: boolean;
};
type NoticeRows = { page: Array<{ noticeToken: QueueNoticeToken }> };

async function authorize(ctx: Ctx, args: QueueNoticeScope) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  const roles =
    args.context === "dispatch" && args.mode === "delivery"
      ? ["gerente", "delivery"]
      : args.context === "presencial"
        ? ["gerente", "atendente", "caixa"]
        : ["gerente", "atendente"];
  if (
    !args.unit ||
    args.unit === "*" ||
    (args.context === "delivery" && args.unit !== "matriz") ||
    !hasOperationalRole(resolved.operator, roles, args.unit) ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return resolved.operator;
}

// Use the same authorized list filters and projections without native cursors.
// The snapshot and receipt mutation each read several queues in one transaction.
async function noticeTokens(
  ctx: Ctx,
  name: string,
  args: Record<string, unknown>,
) {
  const ref = makeFunctionReference<
    "query",
    Record<string, unknown>,
    NoticeRows
  >(name);
  const result = await ctx.runQuery(ref, {
    ...args,
    paginationOpts: { numItems: 100, cursor: null },
    readAllForNotices: true,
  });
  return [
    ...new Map(
      result.page.map(({ noticeToken }) => [noticeToken.key, noticeToken]),
    ).values(),
  ];
}

async function dispatchEntries(
  ctx: Ctx,
  args: QueueNoticeScope,
  actor: Actor,
): Promise<QueueEntries[]> {
  const mode = args.mode ?? "atendimento";
  const scope = {
    credential: args.credential,
    unit: args.unit,
    mode,
    ...(args.filters ? { filters: args.filters } : {}),
  };
  const assigned = await noticeTokens(ctx, "operations/dispatch:listSource", {
    ...scope,
    state: "assigned",
  });
  if (mode === "atendimento") {
    assigned.push(
      ...(await noticeTokens(ctx, "operations/dispatch:readySource", {
        ...scope,
        origin: "catalog",
      })),
    );
    assigned.push(
      ...(await noticeTokens(ctx, "operations/dispatch:readySource", {
        ...scope,
        origin: "pdv",
      })),
    );
  }
  const [enRoute, delivered, settlement] = await Promise.all([
    noticeTokens(ctx, "operations/dispatch:listSource", {
      ...scope,
      state: "en_route",
    }),
    noticeTokens(ctx, "operations/dispatch:listSource", {
      ...scope,
      state: "delivered",
    }),
    noticeTokens(ctx, "operations/finance:queueSource", {
      ...scope,
      mode: isManagerRole(actor.role) ? "caixa" : mode,
      view: "settlement",
    }),
  ]);
  return [
    {
      value: "assigned",
      tokens: [
        ...new Map(assigned.map((token) => [token.key, token])).values(),
      ],
      available: true,
    },
    { value: "en_route", tokens: enRoute, available: true },
    { value: "delivered", tokens: delivered, available: true },
    { value: "settlement", tokens: settlement, available: true },
    { value: "finalized", tokens: [], available: true, archive: true },
  ];
}

async function queueEntries(
  ctx: Ctx,
  args: QueueNoticeScope,
  actor: Actor,
): Promise<QueueEntries[]> {
  if (args.context === "dispatch") return dispatchEntries(ctx, args, actor);
  if (args.context === "presencial") {
    const scope = { credential: args.credential, unit: args.unit };
    const values = [
      "balcao",
      "mesa",
      "open",
      "preparing",
      "ready",
      "delivered",
      "served",
    ];
    const result = await Promise.all(
      values.map(async (value) => ({
        value,
        available: true,
        tokens: await noticeTokens(ctx, "venda/presencial:listSource", {
          ...scope,
          view: value,
          ...(["open", "preparing", "ready", "delivered", "served"].includes(
            value,
          ) && args.section
            ? { section: args.section }
            : {}),
        }),
      })),
    );
    return [
      ...result,
      { value: "completed", tokens: [], available: true, archive: true },
      { value: "history", tokens: [], available: true, archive: true },
    ];
  }
  const scope = {
    credential: args.credential,
    unit: args.unit,
    mode: "atendimento",
  };
  const result: QueueEntries[] = await Promise.all(
    [
      { value: "received", endpoint: "catalog/tracking:operatorQueueSource" },
      {
        value: "preparing",
        endpoint: "catalog/tracking:operatorOverviewSource",
        view: "preparing",
      },
    ].map(async ({ value, endpoint, view }) => ({
      value,
      available: true,
      tokens: await noticeTokens(ctx, endpoint, {
        ...scope,
        ...(view ? { view } : {}),
      }),
    })),
  );
  result.push({
    value: "completed",
    tokens: [],
    available: true,
    archive: true,
  });
  for (const value of [
    "ready",
    "delivery",
    "returning",
    "settlement",
  ] as const) {
    const tokens = (
      await Promise.all(
        ["catalog", "pdv"].map((origin) =>
          noticeTokens(ctx, "operations/dispatch:journeySource", {
            ...scope,
            stage: value,
            origin,
          }),
        ),
      )
    ).flat();
    result.push({ value, tokens, available: true });
  }
  const separationAvailable = (
    await assignedStations(ctx, actor, args.unit)
  ).includes("separacao");
  const separation = separationAvailable
    ? [
        ...(await noticeTokens(ctx, "catalog/preparation:queueSource", {
          ...scope,
          sector: "atendimento",
        })),
        ...(await noticeTokens(ctx, "venda/presencialPreparation:queueSource", {
          credential: args.credential,
          unit: args.unit,
          sector: "atendimento",
        })),
      ]
    : [];
  result.push({
    value: "separacao",
    tokens: separation,
    available: separationAvailable,
  });
  result.push(
    { value: "all", tokens: [], available: true, archive: true },
    { value: "history", tokens: [], available: true, archive: true },
  );
  return result;
}

export const snapshot = query({
  args: scopeValidator,
  returns: v.object({
    queues: v.array(
      v.object({
        value: v.string(),
        count: v.union(v.number(), v.null()),
        unread: v.boolean(),
        available: v.boolean(),
        revision: v.optional(v.string()),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const entries = await queueEntries(ctx, args, actor);
    return {
      queues: await Promise.all(
        entries.map(async (entry) => ({
          value: entry.value,
          available: entry.available,
          count: entry.archive || !entry.available ? null : entry.tokens.length,
          revision: entry.available && !entry.archive
            ? (await noticeToken(entry.value, entry.tokens
              .map(({ key, revision }) => `${key}:${revision}`).sort())).revision
            : undefined,
          unread:
            entry.available &&
            (
              await Promise.all(
                entry.tokens.map(async (token) => {
                  // Read receipts for current rows, never accumulate scans of old orders.
                  const viewed = await ctx.db
                    .query("operationalQueueReceipts")
                    .withIndex("by_operator_queue_key", (q) =>
                      q
                        .eq("operatorRef", actor._id)
                        .eq("unit", args.unit)
                        .eq("context", args.context)
                        .eq("queue", entry.value)
                        .eq("key", token.key),
                    )
                    .unique();
                  return viewed?.revision !== token.revision;
                }),
              )
            ).some(Boolean),
        })),
      ),
    };
  },
});

export const markViewed = mutation({
  args: {
    ...scopeFields,
    queue: v.string(),
    observed: v.array(queueNoticeToken),
  },
  returns: v.object({ marked: v.number() }),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (
      args.observed.length > 100 ||
      new Set(args.observed.map((token) => token.key)).size !==
        args.observed.length ||
      args.observed.some(
        (token) =>
          token.key.length > 180 || !/^[a-f0-9]{64}$/.test(token.revision),
      )
    )
      throw new ConvexError("queue_notice_invalid");
    const entry = (await queueEntries(ctx, args, actor)).find(
      (value) => value.value === args.queue,
    );
    if (!entry?.available) throw new ConvexError("client_forbidden");
    if (entry.archive || !args.observed.length) return { marked: 0 };
    const current = new Map(
      entry.tokens.map((token) => [token.key, token.revision]),
    );
    let marked = 0;
    for (const token of args.observed) {
      // A concurrent update or an item that moved to another queue remains unseen.
      if (current.get(token.key) !== token.revision) continue;
      const previous = await ctx.db
        .query("operationalQueueReceipts")
        .withIndex("by_operator_queue_key", (q) =>
          q
            .eq("operatorRef", actor._id)
            .eq("unit", args.unit)
            .eq("context", args.context)
            .eq("queue", args.queue)
            .eq("key", token.key),
        )
        .unique();
      if (previous?.revision === token.revision) continue;
      const receipt = {
        operatorRef: actor._id,
        unit: args.unit,
        context: args.context,
        queue: args.queue,
        ...token,
        viewedAt: Date.now(),
      };
      if (previous) await ctx.db.patch(previous._id, receipt);
      else await ctx.db.insert("operationalQueueReceipts", receipt);
      marked++;
    }
    return { marked };
  },
});
