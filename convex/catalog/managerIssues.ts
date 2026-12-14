import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { collectCatalogIssues } from "./managerIssueSource";
import {
  attentionAreaValidator,
  attentionPriorityValidator,
  attentionStatusValidator,
  recordedDay,
  type AttentionArea,
  type AttentionPriority,
  type AttentionStatus,
} from "./managerIssueContracts";

const access = { credential: v.string(), unit: v.string() };
type Snapshot = Pick<
  Doc<"managerIssues">,
  | "source"
  | "area"
  | "title"
  | "note"
  | "type"
  | "priority"
  | "productId"
  | "resetId"
  | "date"
  | "collaboratorId"
  | "collaborator"
>;
export type AttentionIssue = Snapshot & {
  key: string;
  status: AttentionStatus;
  version: number;
  reason: string;
  updatedAt: string;
  updatedByName: string;
  groupKey: string;
};
const priorityOrder: Record<AttentionPriority, number> = {
  blocking: 0,
  decision: 1,
  review: 2,
};
const closed = (status: AttentionStatus) =>
  !["open", "analysis"].includes(status);
function snapshot(row: Snapshot): Snapshot {
  return {
    source: row.source,
    area: row.area,
    title: row.title,
    note: row.note,
    type: row.type,
    priority: row.priority,
    date: row.date,
    collaboratorId: row.collaboratorId,
    collaborator: row.collaborator,
    ...(row.productId ? { productId: row.productId } : {}),
    ...(row.resetId ? { resetId: row.resetId } : {}),
  };
}
const fromRecord = (row: Doc<"managerIssues">): AttentionIssue => ({
  ...snapshot(row),
  key: row.key,
  status: row.status,
  version: row.version,
  reason: row.reason,
  updatedAt: row.updatedAt,
  updatedByName: row.updatedByName,
  groupKey: row.productId ? String(row.productId) : row.key,
});
async function sources(
  ctx: Pick<QueryCtx, "db">,
  unit: string,
  includeCatalog = true,
  includePins = true,
): Promise<AttentionIssue[]> {
  const items: AttentionIssue[] = [];
  if (includeCatalog && unit === "matriz") {
    for (const row of await collectCatalogIssues(ctx)) {
      for (const issue of row.issues) {
        items.push({
          key:
            "catalog:" + row.productKey + ":" + issue.origin + ":" + issue.note,
          groupKey: row.productId ? String(row.productId) : row.productKey,
          source: row.productId ? "catalog" : "document",
          area: "catalogo",
          title: row.name,
          note: issue.note,
          type: issue.origin,
          priority:
            issue.origin === "precos" || issue.origin === "disponibilidade"
              ? "blocking"
              : issue.origin === "fotos"
                ? "review"
                : "decision",
          ...(row.productId ? { productId: row.productId } : {}),
          date: issue.date,
          collaboratorId: issue.collaboratorId,
          collaborator: issue.collaborator,
          status: "open",
          version: 0,
          reason: "",
          updatedAt: "",
          updatedByName: "",
        });
      }
    }
  }
  for (const reset of includePins ? await ctx.db.query("pinResets").collect() : []) {
    const target = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", reset.operatorId))
      .unique();
    if (
      !target ||
      !target.units.includes(unit) ||
      Number(target.operatorId) >= 700
    )
      continue;
    const actor = reset.closedBy
      ? await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) =>
            q.eq("operatorId", reset.closedBy!),
          )
          .unique()
      : null;
    items.push({
      key: "pin:" + reset._id,
      groupKey: "pin:" + reset._id,
      source: "pin",
      area: "acessos",
      title: target.name,
      note: "Solicitação de redefinição de PIN.",
      type: "pin",
      priority: "decision",
      resetId: reset._id,
      date: recordedDay(reset._creationTime),
      collaboratorId: target.operatorId,
      collaborator: target.name,
      status:
        reset.status === "pending"
          ? "open"
          : reset.status === "approved"
            ? "resolved"
            : "cancelled",
      version: 0,
      reason:
        reset.status === "approved"
          ? "PIN aprovado."
          : reset.status === "rejected"
            ? "Solicitação recusada."
            : "",
      updatedAt: reset.closedAt ?? "",
      updatedByName: actor?.name ?? "",
    });
  }
  return items;
}
async function records(ctx: Pick<QueryCtx, "db">, unit: string) {
  return ctx.db
    .query("managerIssues")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .collect();
}
export async function currentItems(ctx: Pick<QueryCtx, "db">, unit: string, includeCatalog = true) {
  const stored = (await records(ctx, unit)).filter(row => includeCatalog || row.area !== "catalogo"),
    live = await sources(ctx, unit, includeCatalog);
  const byKey = new Map(stored.map((r) => [r.key, r]));
  const items: AttentionIssue[] = [];
  for (const issue of live) {
    const row = byKey.get(issue.key);
    // Automatic conditions that recur are open again; old closure cannot hide them.
    if (issue.source === "catalog") {
      items.push({
        ...issue,
        status: row?.status === "analysis" ? "analysis" : "open",
        version: row?.version ?? 0,
        updatedAt: row?.updatedAt ?? "",
        updatedByName: row?.updatedByName ?? "",
      });
      if (row && closed(row.status)) items.push(fromRecord(row));
    } else if (issue.source === "document") {
      items.push(row ? fromRecord(row) : issue);
    } else {
      items.push({
        ...issue,
        status:
          !closed(issue.status) && row?.status === "analysis"
            ? "analysis"
            : issue.status,
        version: row?.version ?? 0,
      });
    }
    byKey.delete(issue.key);
  }
  for (const row of byKey.values()) {
    const item = fromRecord(row);
    // A correction saved elsewhere remains verifiable until explicit closure.
    items.push(item);
  }
  return items;
}
/** Resolve the exact authorized records behind a central card, independently of list pagination. */
export const detail = query({
  args: { ...access, keys: v.array(v.string()) },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    if (!args.keys.length || args.keys.length > 100)
      throw new ConvexError("Escolha uma pendência válida.");
    const keys = new Set(args.keys);
    const items = (await currentItems(ctx, args.unit)).filter(issue => keys.has(issue.key));
    return Promise.all(items.map(async issue => {
      const product = issue.productId ? await ctx.db.get(issue.productId) : null;
      // The specific photo check is defined by collectCatalogIssues, not the generic hero image.
      const recommendedImageUrl = issue.type === "fotos" && product?.documentalId === "BEB-004"
        ? "/catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg" : undefined;
      return {...issue,recommendedImageUrl};
    }));
  },
});

export const list = query({
  args: {
    ...access,
    paginationOpts: paginationOptsValidator,
    filters: v.object({
      state: v.union(
        v.literal("open"),
        v.literal("analysis"),
        v.literal("history"),
      ),
      area: v.optional(attentionAreaValidator),
      search: v.optional(v.string()),
      type: v.optional(v.string()),
      from: v.optional(v.string()),
      to: v.optional(v.string()),
      collaborator: v.optional(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const f = args.filters;
    for (const day of [f.from, f.to])
      if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day))
        throw new ConvexError("Período inválido.");
    if (f.from && f.to && f.from > f.to)
      throw new ConvexError("Período inválido.");
    const items = await currentItems(ctx, args.unit);
    const counts = { open: 0, analysis: 0, history: 0 };
    items.forEach(
      (i) =>
        counts[
          closed(i.status) ? "history" : (i.status as "open" | "analysis")
        ]++,
    );
    const text = (f.search ?? "")
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const filtered = items.filter(
      (i) =>
        (f.state === "history" ? closed(i.status) : i.status === f.state) &&
        (!f.area || i.area === f.area) &&
        (!f.type || i.type === f.type) &&
        (!f.from ||
          (i.updatedAt ? recordedDay(i.updatedAt) : i.date) >= f.from) &&
        (!f.to || (i.updatedAt ? recordedDay(i.updatedAt) : i.date) <= f.to) &&
        (!f.collaborator || i.collaboratorId === f.collaborator) &&
        (!text ||
          (i.title + " " + i.note)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .includes(text)),
    );
    const groups = new Map<
      string,
      {
        key: string;
        title: string;
        area: AttentionArea;
        issues: AttentionIssue[];
      }
    >();
    for (const i of filtered) {
      const key = i.area + ":" + i.groupKey;
      const group = groups.get(key) ?? {
        key,
        title: i.title,
        area: i.area,
        issues: [],
      };
      group.issues.push(i);
      groups.set(key, group);
    }
    const sorted = [...groups.values()];
    sorted.forEach((g) =>
      g.issues.sort(
        (a, b) =>
          priorityOrder[a.priority] - priorityOrder[b.priority] ||
          a.key.localeCompare(b.key),
      ),
    );
    const areas = ["catalogo", "pedidos", "producao", "financeiro", "acessos"];
    sorted.sort(
      (a, b) =>
        areas.indexOf(a.area) - areas.indexOf(b.area) ||
        priorityOrder[a.issues[0].priority] -
          priorityOrder[b.issues[0].priority] ||
        a.title.localeCompare(b.title, "pt-BR"),
    );
    const cursor = args.paginationOpts.cursor;
    if (cursor && !/^attention:\d+$/.test(cursor))
      throw new ConvexError("Página inválida.");
    const start = cursor ? Number(cursor.slice(10)) : 0,
      end = start + Math.min(50, Math.max(1, args.paginationOpts.numItems));
    const buckets = areas.map((area) =>
      sorted.filter((group) => group.area === area),
    );
    const areaCounts = Object.fromEntries(
      areas.map((area) => [
        area,
        filtered.filter((issue) => issue.area === area).length,
      ]),
    );
    return {
      page: buckets.flatMap((bucket) => bucket.slice(start, end)),
      areaCounts,
      total: filtered.length,
      counts,
      isDone: buckets.every((bucket) => end >= bucket.length),
      continueCursor: "attention:" + end,
      collaborators: [
        ...new Map(
          items.map((i) => [
            i.collaboratorId,
            { id: i.collaboratorId, name: i.collaborator },
          ]),
        ).values(),
      ],
      types: [...new Set(items.map((i) => i.type))],
    };
  },
});
export const events = query({
  args: { ...access, key: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    return ctx.db
      .query("managerIssueEvents")
      .withIndex("by_unit_key", (q) =>
        q.eq("unit", args.unit).eq("key", args.key),
      )
      .order("desc")
      .take(100);
  },
});
async function write(
  ctx: MutationCtx,
  actor: Doc<"operators">,
  unit: string,
  key: string,
  data: Snapshot,
  status: AttentionStatus,
  reason: string,
  row: Doc<"managerIssues"> | null,
) {
  const date = new Date().toISOString();
  const next = {
    unit,
    key,
    ...snapshot(data),
    status,
    reason,
    updatedAt: date,
    updatedBy: actor.operatorId,
    updatedByName: actor.name,
    version: (row?.version ?? 0) + 1,
  };
  if (row) await ctx.db.patch(row._id, next);
  else await ctx.db.insert("managerIssues", next);
  await ctx.db.insert("managerIssueEvents", {
    unit,
    key,
    action: status,
    reason,
    date,
    actorId: actor.operatorId,
    actorName: actor.name,
    snapshot: snapshot(data),
  });
}
export async function catalogReviewIssues(ctx: QueryCtx, unit: string, productId?: Id<"products">) {
  return (await sources(ctx, unit, true, false)).filter(issue =>
    issue.source === "catalog" && issue.productId && (!productId || issue.productId === productId));
}

export async function resolveCorrectedCatalogReviewIssues(
  ctx: MutationCtx, actor: Doc<"operators">, unit: string, productId: Id<"products">, before: AttentionIssue[],
) {
  if (!before.length) return;
  const remaining = new Set((await catalogReviewIssues(ctx, unit, productId)).map(issue => issue.key));
  for (const issue of before) {
    if (remaining.has(issue.key)) continue;
    const row = await ctx.db.query("managerIssues").withIndex("by_unit_key", q => q.eq("unit", unit).eq("key", issue.key)).unique();
    await write(ctx, actor, unit, issue.key, issue, "resolved", "Correção salva e condição conferida no catálogo.", row);
  }
}

function required(value: string, label: string, max = 2000) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max)
    throw new ConvexError(
      "Informe " + label + " (até " + max + " caracteres).",
    );
  return trimmed;
}
export const create = mutation({
  args: {
    ...access,
    title: v.string(),
    note: v.string(),
    area: attentionAreaValidator,
    priority: attentionPriorityValidator,
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const id = await ctx.db.insert("managerIssueEvents", {
      unit: args.unit,
      key: "",
      action: "created",
      reason: required(args.note, "o problema"),
      date: new Date().toISOString(),
      actorId: actor.operatorId,
      actorName: actor.name,
    });
    const key = "manual:" + id;
    await ctx.db.patch(id, { key });
    await write(
      ctx,
      actor,
      args.unit,
      key,
      {
        source: "manual",
        area: args.area,
        priority: args.priority,
        title: required(args.title, "o título", 200),
        note: required(args.note, "o problema"),
        type: "manual",
        date: recordedDay(Date.now()),
        collaboratorId: actor.operatorId,
        collaborator: actor.name,
      },
      "open",
      "",
      null,
    );
    return key;
  },
});
export const change = mutation({
  args: {
    ...access,
    key: v.string(),
    expectedVersion: v.number(),
    status: attentionStatusValidator,
    reason: v.string(),
    title: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const row = await ctx.db
      .query("managerIssues")
      .withIndex("by_unit_key", (q) =>
        q.eq("unit", args.unit).eq("key", args.key),
      )
      .unique();
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError(
        "A pendência foi alterada. Reabra o detalhe e tente novamente.",
      );
    const live = (await sources(ctx, args.unit)).find(
      (i) => i.key === args.key,
    );
    if (!row && !live)
      throw new ConvexError("Pendência não encontrada nesta unidade.");
    const data = live ?? row!;
    if (
      data.source === "pin" &&
      args.status !== "analysis" &&
      args.status !== "open"
    )
      throw new ConvexError("Use Aprovar ou Recusar na solicitação de PIN.");
    if (data.source === "pin" && live && closed(live.status))
      throw new ConvexError("Esta solicitação de PIN já foi encerrada.");
    if (data.source === "catalog") {
      if (["cancelled", "archived"].includes(args.status))
        throw new ConvexError("Corrija esta pendência na origem.");
      if (args.status === "resolved" && live)
        throw new ConvexError(
          "A condição ainda existe no catálogo. Salve a correção antes de resolver.",
        );
    }
    if (
      data.source === "document" &&
      ["cancelled", "archived"].includes(args.status)
    )
      throw new ConvexError("Registre a decisão gerencial antes de resolver.");
    if (
      (args.title !== undefined || args.note !== undefined) &&
      data.source !== "manual"
    )
      throw new ConvexError("Edite a informação na origem.");
    const reason = closed(args.status)
      ? required(args.reason, "o motivo ou a decisão")
      : args.reason.trim();
    const next = {
      ...snapshot(data),
      ...(args.title !== undefined
        ? { title: required(args.title, "o título", 200) }
        : {}),
      ...(args.note !== undefined
        ? { note: required(args.note, "o problema") }
        : {}),
    };
    await write(
      ctx,
      actor,
      args.unit,
      args.key,
      next,
      args.status,
      reason,
      row,
    );
  },
});
