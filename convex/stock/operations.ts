import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireManagerSession } from "../auth/sessionUtils";
import { normalizeSearchText } from "../textSearch";
import { stockItem, stockScope } from "./contracts";
import { purchasedCost } from "../management/resultsModel";
import {
  actorFact, assertStockItem, postStockMovement, requireStockAccess, stockBalance, stockControl, validMilli,
} from "./ledger";

const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus", year: "numeric", month: "2-digit", day: "2-digit" });
const day = (at: number) => date.format(at);
function nextInventory(last: number | undefined, frequency: number) {
  return last === undefined ? null : day(last + frequency * 86_400_000);
}
function validateRequest(requestId: string) {
  if (!/^[a-f0-9]{64}$/.test(requestId)) throw new ConvexError("Identificador de lançamento inválido.");
}

export const overview = query({
  args: { ...stockScope, refreshMinute: v.optional(v.number()) },
  handler: async (ctx, { credential, unit }) => {
    await requireStockAccess(ctx, { credential, unit });
    const today = day(Date.now());
    const [control, negative, pending, bench, recent, reviews] = await Promise.all([
      stockControl(ctx, unit),
      ctx.db.query("stockBalances").withIndex("by_unit_balance", q => q.eq("unit", unit).lt("quantityMilli", 0)).take(21),
      ctx.db.query("stockInventories").withIndex("by_unit_state", q => q.eq("unit", unit).eq("state", "pending")).order("desc").first(),
      ctx.db.query("stockBenchEntries").withIndex("by_day", q => q.eq("unit", unit).eq("day", today)).order("desc").take(12),
      ctx.db.query("stockInventories").withIndex("by_unit_state", q => q.eq("unit", unit).eq("state", "recount")).order("desc").first(),
      ctx.db.query("stockSaleApplications").withIndex("by_unit_review", q => q.eq("unit", unit).eq("needsReview", true)).order("desc").take(8),
    ]);
    const name = async (id: (typeof negative)[number]["productId"]) => (await ctx.db.get(id))?.name ?? "Item fora do cadastro";
    const frequencyDays = control?.frequencyDays ?? 7;
    const recount = recent?.reviewed && recent.reviewed.at > (control?.lastApprovedAt ?? 0) ? recent : null;
    return {
      openedAt: control?.openedAt ?? null, frequencyDays, today, suggestedDay: nextInventory(control?.lastApprovedAt, frequencyDays),
      negative: await Promise.all(negative.slice(0, 20).map(async line => ({ ...line, name: await name(line.productId) }))),
      moreNegative: negative.length > 20,
      pending: pending && { ...pending, lines: await Promise.all(pending.lines.map(async line => ({ ...line, name: await name(line.productId) }))) },
      recount: recount && { opening: recount.opening, note: recount.note, at: recount.reviewed?.at },
      bench: await Promise.all(bench.map(async line => ({ ...line, name: await name(line.productId) }))),
      reviews: reviews.map(review => ({ id: review._id, orderKey: review.orderKey, at: review.appliedAt, issues: review.issues })),
    };
  },
});

export const search = query({
  args: { ...stockScope, term: v.string() },
  handler: async (ctx, { credential, unit, term }) => {
    await requireStockAccess(ctx, { credential, unit });
    const word = normalizeSearchText(term.trim());
    if (word.length < 2 || word.length > 100) return [];
    const products = await ctx.db.query("products").collect();
    return Promise.all(products.filter(product => normalizeSearchText(product.name).includes(word)).slice(0, 20).map(async product => {
      const measure = product.saleUnit ?? "unidade";
      const balance = await stockBalance(ctx, { unit, productId: product._id, measure });
      return { productId: product._id, name: product.name, productClass: product.productClass, origin: product.origin,
        measure, quantityMilli: balance?.quantityMilli ?? 0, revision: balance?.revision ?? 0 };
    }));
  },
});

export const balance = query({
  args: { ...stockScope, ...stockItem },
  handler: async (ctx, { credential, unit, productId, measure }) => {
    await requireStockAccess(ctx, { credential, unit });
    return (await stockBalance(ctx, { unit, productId, measure }))?.quantityMilli ?? 0;
  },
});

export const setFrequency = mutation({
  args: { ...stockScope, days: v.number() },
  handler: async (ctx, { credential, unit, days }) => {
    await requireManagerSession(ctx, credential, unit);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new ConvexError("Informe de 1 a 365 dias.");
    const control = await stockControl(ctx, unit);
    if (control) await ctx.db.patch(control._id, { frequencyDays: days });
    else await ctx.db.insert("stockControls", { unit, frequencyDays: days });
  },
});

export const recordBench = mutation({
  args: { ...stockScope, ...stockItem, requestId: v.string(), usableMilli: v.number(), discardedMilli: v.number(),
    destination: v.string(), reason: v.string() },
  handler: async (ctx, { credential, unit, requestId, productId, measure, usableMilli, discardedMilli, destination, reason }) => {
    const actor = await requireStockAccess(ctx, { credential, unit });
    validateRequest(requestId);
    const item = { productId, measure };
    const product = await assertStockItem(ctx, item);
    const target = destination.trim(), detail = reason.trim();
    if (!validMilli(usableMilli, measure) || !validMilli(discardedMilli, measure) || usableMilli + discardedMilli === 0 ||
      (usableMilli > 0 && target.length < 3) || (discardedMilli > 0 && detail.length < 3) || target.length > 400 || detail.length > 400)
      throw new ConvexError("Confira as quantidades e informe o destino da sobra ou o motivo do descarte.");
    const prior = await ctx.db.query("stockBenchEntries").withIndex("by_request", q =>
      q.eq("unit", unit).eq("requestId", requestId)).unique();
    if (prior) {
      if (prior.actorId !== actor._id || prior.productId !== productId || prior.measure !== measure ||
        prior.usableMilli !== usableMilli || prior.discardedMilli !== discardedMilli || prior.destination !== target || prior.reason !== detail)
        throw new ConvexError("O lançamento já foi usado com outros dados.");
      return prior._id;
    }
    const at = Date.now();
    const id = await ctx.db.insert("stockBenchEntries", { unit, ...item, requestId, day: day(at), at, actorId: actor._id,
      usableMilli, discardedMilli, destination: target, reason: detail });
    if (discardedMilli > 0) await postStockMovement(ctx, { unit, ...item, key: `bench:${id}`, kind: "discard",
      deltaMilli: -discardedMilli, actorId: actor._id, at, commercialSector: product.commercialSector,
      costCents: await purchasedCost(ctx, unit, productId, measure, discardedMilli, at) });
    return id;
  },
});

const countLine = v.object({ ...stockItem, countedMilli: v.number(), revision: v.number() });
export const submitInventory = mutation({
  args: { ...stockScope, requestId: v.string(), opening: v.boolean(), lines: v.array(countLine) },
  handler: async (ctx, { credential, unit, requestId, opening, lines }) => {
    const actor = await requireStockAccess(ctx, { credential, unit });
    validateRequest(requestId);
    const existing = await ctx.db.query("stockInventories").withIndex("by_request", q =>
      q.eq("unit", unit).eq("requestId", requestId)).unique();
    if (existing) {
      if (existing.submitted.actor.operatorId !== actor._id || existing.opening !== opening || existing.lines.length !== lines.length ||
        existing.lines.some((row, index) => row.productId !== lines[index].productId || row.measure !== lines[index].measure ||
          row.countedMilli !== lines[index].countedMilli || row.revision !== lines[index].revision))
        throw new ConvexError("A contagem já foi usada com outros dados.");
      return existing._id;
    }
    if (!lines.length || lines.length > 250 || new Set(lines.map(row => row.productId)).size !== lines.length)
      throw new ConvexError("Informe de 1 a 250 itens distintos.");
    const control = await stockControl(ctx, unit);
    if ((control?.openedAt === undefined) !== opening) throw new ConvexError("Atualize o estado da abertura da unidade.");
    if (await ctx.db.query("stockInventories").withIndex("by_unit_state", q => q.eq("unit", unit).eq("state", "pending")).first())
      throw new ConvexError("A unidade já tem uma contagem aguardando revisão.");
    const snapshot = await Promise.all(lines.map(async line => {
      await assertStockItem(ctx, line);
      const balance = await stockBalance(ctx, { unit, ...line });
      if ((balance?.revision ?? 0) !== line.revision)
        throw new ConvexError("O saldo de um item mudou. Selecione o item novamente e refaça sua contagem.");
      if (!validMilli(line.countedMilli, line.measure)) throw new ConvexError("Confira as quantidades contadas.");
      return { ...line, expectedMilli: balance?.quantityMilli ?? 0 };
    }));
    return ctx.db.insert("stockInventories", { unit, requestId, opening, lines: snapshot, state: "pending", submitted: actorFact(actor) });
  },
});

export const reviewInventory = mutation({
  args: { ...stockScope, inventoryId: v.id("stockInventories"), approve: v.boolean(), note: v.string() },
  handler: async (ctx, { credential, unit, inventoryId, approve, note }) => {
    const actor = await requireManagerSession(ctx, credential, unit);
    const row = await ctx.db.get(inventoryId);
    if (!row || row.unit !== unit) throw new ConvexError("Contagem indisponível.");
    if (row.state !== "pending") return row.state;
    const reason = note.trim();
    if ((!approve && reason.length < 3) || reason.length > 400) throw new ConvexError("Informe o motivo para recontagem.");
    const reviewed = actorFact(actor);
    const control = await stockControl(ctx, unit);
    const balances = await Promise.all(row.lines.map(line => stockBalance(ctx, { unit, ...line })));
    const stale = balances.some((balance, index) => (balance?.revision ?? 0) !== row.lines[index].revision) ||
      row.opening !== (control?.openedAt === undefined);
    if (!approve || stale) {
      await ctx.db.patch(row._id, { state: "recount", reviewed,
        note: stale ? "O saldo mudou após o envio. Faça uma nova contagem." : reason });
      return "recount" as const;
    }
    for (const line of row.lines) {
      const { productId, measure, countedMilli, expectedMilli } = line;
      await assertStockItem(ctx, { productId, measure });
      await postStockMovement(ctx, { unit, productId, measure, key: `inventory:${inventoryId}:${productId}`,
        kind: "inventory", deltaMilli: countedMilli - expectedMilli, at: reviewed.at, actorId: actor._id });
    }
    const patch = { lastApprovedAt: reviewed.at, ...(row.opening && { openedAt: reviewed.at }) };
    if (control) await ctx.db.patch(control._id, patch);
    else await ctx.db.insert("stockControls", { unit, frequencyDays: 7, ...patch });
    await ctx.db.patch(row._id, { state: "approved", reviewed, note: reason || undefined });
    return "approved" as const;
  },
});
