import { collectCatalogIssues } from "./managerIssueSource";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { findCustomerContext } from "./customerContexts";
import { requireManagerSession } from "../auth/sessionUtils";
import {
  bagInputValidator,
  bagProjectionValidator,
  bagQuoteValidator,
  type BagQuote,
} from "./bagContracts";
import { resolveBag } from "./bagResolver";
import {
  issueFiltersValidator,
  type ManagerIssue,
} from "./managerIssueContracts";

function publicQuote(row: Doc<"catalogBagQuotes">): BagQuote {
  return {
    contractVersion: row.contractVersion,
    unit: row.unit,
    contextVersion: row.contextVersion,
    items: row.items,
    issues: row.issues,
    subtotalCents: row.subtotalCents,
    conditionsHash: row.conditionsHash,
    priceChanged: row.priceChanged,
    quoteId: row._id,
    issuedAt: row.issuedAt,
    confirmedAt: row.confirmedAt ?? null,
  };
}
export const preview = query({
  args: { credential: v.string(), items: v.array(bagInputValidator) },
  returns: v.union(bagProjectionValidator, v.null()),
  handler: async (ctx, args) => {
    const context = await findCustomerContext(ctx, args.credential);
    if (
      !context ||
      context.revokedAt !== undefined ||
      context.unit !== "matriz"
    )
      return null;
    return resolveBag(ctx, args.items, context.version);
  },
});
export const quote = mutation({
  args: {
    credential: v.string(),
    requestId: v.string(),
    expectedContextVersion: v.number(),
    items: v.array(bagInputValidator),
    confirm: v.boolean(),
    expectedConditionsHash: v.union(v.string(), v.null()),
  },
  returns: bagQuoteValidator,
  handler: async (ctx, args) => {
    if (!/^[a-f0-9]{64}$/.test(args.requestId))
      throw new ConvexError("bag_invalid_request");
    const context = await findCustomerContext(ctx, args.credential);
    if (
      !context ||
      context.revokedAt !== undefined ||
      context.unit !== "matriz"
    )
      throw new ConvexError("customer_context_unavailable");
    const fingerprint = JSON.stringify([
      args.expectedContextVersion,
      args.items,
      args.confirm,
      args.expectedConditionsHash,
    ]);
    const previous = await ctx.db
      .query("catalogBagQuotes")
      .withIndex("by_request", (q) =>
        q.eq("contextId", context._id).eq("requestId", args.requestId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("bag_invalid_request");
      return publicQuote(previous);
    }
    if (context.version !== args.expectedContextVersion)
      throw new ConvexError("customer_context_conflict");
    const current = await resolveBag(ctx, args.items, context.version),
      issuedAt = Date.now();
    const confirmed =
      args.confirm &&
      current.issues.length === 0 &&
      current.conditionsHash === args.expectedConditionsHash;
    const id = await ctx.db.insert("catalogBagQuotes", {
      ...current,
      contextId: context._id,
      requestId: args.requestId,
      fingerprint,
      inputs: args.items,
      issuedAt,
      ...(confirmed ? { confirmedAt: issuedAt } : {}),
    });
    const row = await ctx.db.get(id);
    if (!row) throw new ConvexError("customer_context_unavailable");
    return publicQuote(row);
  },
});
// Used by the future 5.5 submission transaction; old snapshots are never patched.
export async function requireConfirmedBagQuote(
  ctx: QueryCtx,
  credential: string,
  quoteId: Id<"catalogBagQuotes">,
) {
  const context = await findCustomerContext(ctx, credential),
    saved = await ctx.db.get(quoteId);
  if (
    !context ||
    context.revokedAt !== undefined ||
    !saved ||
    context.unit !== "matriz" ||
    saved.contextId !== context._id ||
    saved.contextVersion !== context.version ||
    saved.confirmedAt === undefined
  )
    throw new ConvexError("bag_review_required");
  const current = await resolveBag(ctx, saved.inputs, context.version);
  if (current.issues.length || current.conditionsHash !== saved.conditionsHash)
    throw new ConvexError("bag_review_required");
  return publicQuote(saved);
}

// Live observations remain until their underlying commercial records are actually decided.
// This query grants no availability, changes no price, and creates no customer issue.
export const observations = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    paginationOpts: paginationOptsValidator,
    filters: v.optional(issueFiltersValidator),
  },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    if (args.unit !== "matriz") throw new ConvexError("bag_forbidden");
    const filters = args.filters ?? {};
    for (const date of [filters.from, filters.to])
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
        throw new ConvexError("Período inválido.");
    if (filters.from && filters.to && filters.from > filters.to)
      throw new ConvexError("Período inválido.");
    const rows = await collectCatalogIssues(ctx);
    const collaborators = new Map<string, string>();
    for (const row of rows)
      for (const issue of row.issues)
        collaborators.set(issue.collaboratorId, issue.collaborator);
    const matches = (issue: ManagerIssue) =>
      (!filters.origin || issue.origin === filters.origin) &&
      (!filters.from || issue.date >= filters.from) &&
      (!filters.to || issue.date <= filters.to) &&
      (!filters.collaborator || issue.collaboratorId === filters.collaborator);
    const filtered = rows
      .map((row) => ({ ...row, issues: row.issues.filter(matches) }))
      .filter((row) => row.issues.length)
      .map((row) => ({ ...row, notes: row.issues.map((issue) => issue.note) }))
      .sort(
        (a, b) =>
          b.issues[0].date.localeCompare(a.issues[0].date) ||
          a.name.localeCompare(b.name, "pt-BR") ||
          a.productKey.localeCompare(b.productKey),
      );
    const cursor = args.paginationOpts.cursor;
    if (cursor && !/^issues:\d+$/.test(cursor))
      throw new ConvexError("Página inválida. Ajuste os filtros novamente.");
    const offset = cursor ? Number(cursor.slice(7)) : 0;
    const end =
      offset + Math.min(100, Math.max(1, args.paginationOpts.numItems));
    return {
      page: filtered.slice(offset, end),
      isDone: end >= filtered.length,
      continueCursor: `issues:${end}`,
      total: filtered.length,
      collaborators: [...collaborators]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    };
  },
});
