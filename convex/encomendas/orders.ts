import { ConvexError, v } from "convex/values";
import { makeFunctionReference, paginationOptsValidator } from "convex/server";
import {
  query,
  mutation,
  internalQuery,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { authorize, operation, event } from "../venda/presencialUtils";
import {
  resolveConfiguredItems,
  insertConfiguredItems,
} from "../venda/configuredItems";
import { bagInputValidator } from "../catalog/bagContracts";
import { formatSaleQuantity } from "../catalog/saleQuantity";
import { enqueuePresencialItems } from "../venda/presencialPreparation";
import { financialRecord } from "../operations/financeHelpers";
import { netReceived } from "../operations/financeContracts";
import { readServiceJourney } from "../operations/serviceJourney";
import {
  operationalCardProjection,
  matchesOrderContact,
  canReadOperationalOrder,
} from "../operations/orderCardHelpers";
import {
  fulfillmentOptions,
  projectFulfillment,
} from "../operations/changeFulfillment";
import {
  filteredQueuePage,
  type FilteredPage,
} from "../operations/filteredQueuePage";
import { orderedQueuePage, pdvArrival, queueKey, queueOrder } from "../operations/orderQueueOrdering";
import {
  encomendaStage,
  encomendaPeriod,
  encomendaDetails,
  encomendaRange,
  type EncomendaStage,
} from "./contracts";

const scope = { credential: v.string(), unit: v.string() };
type Scope = { credential: string; unit: string };
type Ctx = QueryCtx | MutationCtx;
export async function requireEncomenda(
  ctx: Ctx,
  args: Scope & { pedidoId: Id<"pedidos"> },
) {
  const actor = await authorize(ctx, args),
    order = await ctx.db.get(args.pedidoId);
  if (!order || order.unit !== args.unit || !order.encomenda)
    throw new ConvexError("client_unavailable");
  return { actor, order };
}
export async function stageFor(
  ctx: Ctx,
  row: Doc<"pedidos">,
): Promise<EncomendaStage> {
  if (
    row.status === "cancelado" ||
    row.statusEntidade === "cancelado" ||
    row.adjustmentCancelled
  )
    return "cancelled";
  if (row.status === "pago" || ["pronto", "entregue"].includes(row.status)) {
    const journey = await readServiceJourney(ctx, row.unit, {
      kind: "presencial",
      pedidoId: row._id,
    });
    // A legacy paid state is not proof of physical handoff.
    if (journey?.stage === "completed") return "completed";
    return "ready";
  }
  if (
    row.encomenda?.startedAt !== undefined ||
    !["aberto", "reaberto"].includes(row.status)
  )
    return "preparing";
  return row.encomenda?.confirmedAt !== undefined ? "scheduled" : "confirm";
}
async function orderItems(ctx: Ctx, order: Doc<"pedidos">) {
  const rows = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  if (rows.some((row) => row.unit !== order.unit))
    throw new ConvexError("client_unavailable");
  return rows.filter((row) => row.statusEntidade === "ativo");
}
async function projection(ctx: QueryCtx, order: Doc<"pedidos">) {
  const ref = { kind: "presencial" as const, pedidoId: order._id };
  const [items, stage, record, card] = await Promise.all([
    orderItems(ctx, order),
    stageFor(ctx, order),
    financialRecord(ctx, order.unit, ref),
    operationalCardProjection(ctx, order.unit, ref),
  ]);
  const totalCents = Math.round(order.totalLiquido * 100),
    receivedCents = netReceived(record),
    itemCount = items.reduce(
      (sum, row) =>
        sum +
        (row.configurationSnapshot?.saleUnit === "kg" ? 1 : row.quantidade),
      0,
    );
  return {
    id: order._id,
    number: order.numero,
    name: order.clienteNomeSnapshot ?? "",
    phone: order.clienteTelefoneSnapshot ?? "",
    dueAt: order.encomenda!.dueAt,
    version: order.encomenda!.version,
    stage,
    fulfillment:
      order.modalidadeAtendimento === "delivery"
        ? ("delivery" as const)
        : ("pickup" as const),
    totalCents,
    receivedCents,
    remainingCents: totalCents - receivedCents,
    product: items
      .map(
        (row) =>
          `${formatSaleQuantity(row.quantidade, row.configurationSnapshot?.saleUnit ?? row.catalogSnapshot?.saleUnit)} ${row.nomeProdutoSnapshot}`,
      )
      .join(" · "),
    itemCount,
    ...(card.cardSummary
      ? { cardSummary: { ...card.cardSummary, itemCount } }
      : {}),
  };
}
const listArgs = {
  ...scope,
  period: encomendaPeriod,
  stage: v.optional(encomendaStage),
  search: v.optional(v.string()),
  orderBy: v.optional(queueOrder),
  paginationOpts: paginationOptsValidator,
};
export const listSource = internalQuery({
  args: listArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const { from, to } = encomendaRange(args.period, Date.now());
    const source = ctx.db
      .query("pedidos")
      .withIndex("by_unit_encomenda_due", (q) =>
        q
          .eq("unit", args.unit)
          .gte("encomenda.dueAt", from)
          .lt("encomenda.dueAt", to),
      )
      .order("asc");
    const ordered = args.orderBy && args.stage && args.stage !== "scheduled";
    const result = ordered
      ? { page: await source.collect(), isDone: true, continueCursor: "" }
      : await source.paginate(args.paginationOpts);
    const matching = [];
    for (const row of result.page) {
      if (
        !matchesOrderContact(
          args.search,
          row.clienteNomeSnapshot ?? "",
          row.clienteTelefoneSnapshot,
          row.numero,
        )
      )
        continue;
      const stage = await stageFor(ctx, row);
      if (
        args.stage
          ? args.stage !== stage
          : stage === "cancelled" || stage === "completed"
      )
        continue;
      matching.push({ ...queueKey(row._id, pdvArrival(row), row.numero, args.orderBy === "number"), row });
    }
    const selected = ordered ? orderedQueuePage(matching, args.paginationOpts) : { ...result, page: matching };
    return { ...selected, page: await Promise.all(selected.page.map(({ row }) => projection(ctx, row))) };
  },
});
type Page = Awaited<ReturnType<typeof projection>>;
export const list = query({
  args: listArgs,
  handler: async (ctx, args): Promise<FilteredPage<Page>> => {
    await authorize(ctx, args);
    if ((args.search?.length ?? 0) > 100)
      throw new ConvexError("tracking_invalid_search");
    const ref = makeFunctionReference<"query", typeof args, FilteredPage<Page>>(
      "encomendas/orders:listSource",
    );
    if (args.orderBy && args.stage && args.stage !== "scheduled") return ctx.runQuery(ref, args);
    return filteredQueuePage(args.paginationOpts, (paginationOpts) =>
      ctx.runQuery(ref, { ...args, paginationOpts }),
    );
  },
});
export const summary = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const rows = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_encomenda_due", (q) =>
        q.eq("unit", args.unit).gt("encomenda.dueAt", 0),
      )
      .take(201);
    const counts = {
      confirm: 0,
      scheduled: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    const orders: { id: Id<"pedidos">; stage: EncomendaStage }[] = [];
    let today = 0,
      tomorrow = 0,
      upcoming = 0;
    const tomorrowRange = encomendaRange("tomorrow", Date.now());
    for (const row of rows.slice(0, 200)) {
      const stage = await stageFor(ctx, row);
      counts[stage]++;
      orders.push({ id: row._id, stage });
      if (stage === "completed" || stage === "cancelled") continue;
      if (row.encomenda!.dueAt < tomorrowRange.from) today++;
      else if (row.encomenda!.dueAt < tomorrowRange.to) tomorrow++;
      else upcoming++;
    }
    return {
      counts,
      today,
      tomorrow,
      upcoming,
      orders,
      limited: rows.length > 200,
    };
  },
});
export const detail = query({
  args: { ...scope, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => {
    const { order } = await requireEncomenda(ctx, args);
    const items = await orderItems(ctx, order);
    return {
      ...(await projection(ctx, order)),
      details: order.encomenda!.details,
      address: order.enderecoEntrega ?? null,
      items: items.map((row) => ({
        id: row._id,
        name: row.nomeProdutoSnapshot,
        quantity: row.quantidade,
        note: row.observacaoItem,
        configuration: row.configurationSnapshot,
      })),
    };
  },
});
export const quote = query({
  args: { ...scope, items: v.array(bagInputValidator) },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return resolveConfiguredItems(ctx, args.items, args.unit);
  },
});
export const productionReference = query({
  args: { ...scope, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => {
    if (
      !(await canReadOperationalOrder(ctx, {
        ...args,
        order: { kind: "presencial", pedidoId: args.pedidoId },
      }))
    )
      throw new ConvexError("client_forbidden");
    const order = await ctx.db.get(args.pedidoId);
    return order?.encomenda
      ? { dueAt: order.encomenda.dueAt, details: order.encomenda.details }
      : null;
  },
});
export const events = query({
  args: {
    ...scope,
    pedidoId: v.id("pedidos"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireEncomenda(ctx, args);
    return ctx.db
      .query("eventosPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});
export const create = mutation({
  args: {
    ...scope,
    requestId: v.string(),
    clientId: v.id("clientRegistrations"),
    dueAt: v.number(),
    details: encomendaDetails,
    items: v.array(bagInputValidator),
    fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
    addressId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "encomenda_criada");
    if (op.previous)
      return op.previous as { version: number; pedidoId: Id<"pedidos"> };
    if (
      !Number.isSafeInteger(args.dueAt) ||
      args.dueAt < Date.now() ||
      Object.values(args.details).some((s) => s.length > 2000) ||
      (args.fulfillment === "delivery" && args.unit !== "matriz")
    )
      throw new ConvexError("encomenda_invalid");
    const client = await ctx.db.get(args.clientId);
    if (
      !client ||
      (client.unit !== args.unit && client.unit !== "*") ||
      client.kind === "general"
    )
      throw new ConvexError("invalid_customer_data");
    const resolved = await resolveConfiguredItems(ctx, args.items, args.unit);
    const previous = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_numero", (q) => q.eq("unit", args.unit))
      .order("desc")
      .first();
    const number = String(
      (previous ? Number(previous.numero) : 0) + 1,
    ).padStart(6, "0");
    if (!/^\d+$/.test(number)) throw new ConvexError("client_unavailable");
    const totalCents = resolved.reduce((sum, item) => sum + item.totalCents, 0);
    if (!Number.isSafeInteger(totalCents) || totalCents <= 0)
      throw new ConvexError("bag_invalid_price");
    const id = await ctx.db.insert("pedidos", {
      numero: number,
      unit: args.unit,
      canalOrigem: "balcao",
      modalidadeAtendimento:
        args.fulfillment === "delivery" ? "delivery" : "retirada",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor._id,
      operadorAberturaNomeSnapshot: actor.name,
      clientRegistrationId: client._id,
      clienteId: client.legacyClientId,
      clienteNomeSnapshot: client.name,
      clienteTelefoneSnapshot: client.phone,
      totalBruto: totalCents / 100,
      totalLiquido: totalCents / 100,
      dataAbertura: new Date().toISOString(),
      encomenda: { dueAt: args.dueAt, version: 1, details: args.details },
    });
    let order = (await ctx.db.get(id))!;
    const specification = [
      `Encomenda · ${new Date(args.dueAt).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho", dateStyle: "short", timeStyle: "short" })}`,
      ...[
        ["Sabores", args.details.flavors],
        ["Peso / unidades", args.details.measure],
        ["Decoração", args.details.decoration],
        ["Observações", args.details.note],
      ]
        .filter(([, value]) => value.trim())
        .map(([label, value]) => `${label}: ${value.trim()}`),
    ].join("\n");
    await insertConfiguredItems(
      ctx,
      order,
      resolved.map((item) => ({
        ...item,
        note: [item.note, specification].filter(Boolean).join("\n"),
      })),
    );
    if (args.fulfillment === "delivery") {
      const options = await fulfillmentOptions(ctx, args.unit, {
          kind: "presencial",
          pedidoId: id,
        }),
        projection = projectFulfillment(options, {
          fulfillment: "delivery",
          addressId: args.addressId ?? null,
        });
      const full = client.addresses.find((a) => a.id === args.addressId);
      if (!full || !full.locationConfirmed)
        throw new ConvexError("change_address_required");
      await ctx.db.patch(id, {
        fulfillmentAdjustment: projection,
        enderecoEntrega: {
          cep: full.cep,
          logradouro: full.logradouro,
          numero: full.numero,
          complemento: full.complemento,
          bairro: full.bairro,
          cidade: full.cidade,
          uf: full.uf,
          referencia: full.referencia,
        },
        totalBruto: (totalCents + projection.amountCents) / 100,
        totalLiquido: (totalCents + projection.amountCents) / 100,
      });
      order = (await ctx.db.get(id))!;
    }
    await event(ctx, order, actor, "encomenda_criada", {
      dueAt: args.dueAt,
      details: args.details,
    });
    // The existing idempotency table records the order identifier in the receipt.
    const result = { version: 1, pedidoId: id };
    await op.record(result);
    return result;
  },
});
export const advance = mutation({
  args: {
    ...scope,
    pedidoId: v.id("pedidos"),
    requestId: v.string(),
    expectedVersion: v.number(),
    action: v.union(v.literal("confirm"), v.literal("start")),
  },
  handler: async (ctx, args) => {
    const { actor, order } = await requireEncomenda(ctx, args),
      op = await operation(ctx, args, actor, `encomenda_${args.action}`);
    if (op.previous) return op.previous;
    if (order.encomenda!.version !== args.expectedVersion)
      throw new ConvexError("encomenda_conflict");
    const stage = await stageFor(ctx, order),
      version = args.expectedVersion + 1,
      fact = { ...order.encomenda!, version };
    if (args.action === "confirm") {
      if (stage !== "confirm") throw new ConvexError("encomenda_conflict");
      fact.confirmedAt = Date.now();
      fact.confirmedBy = actor._id;
    } else {
      if (stage !== "scheduled") throw new ConvexError("encomenda_conflict");
      const items = await orderItems(ctx, order);
      await enqueuePresencialItems(
        ctx,
        order,
        actor,
        items.map((row) => row._id),
      );
      fact.startedAt = Date.now();
      fact.startedBy = actor._id;
    }
    await ctx.db.patch(order._id, { encomenda: fact });
    await event(
      ctx,
      order,
      actor,
      args.action === "confirm"
        ? "encomenda_confirmada"
        : "encomenda_preparo_iniciado",
      { dueAt: fact.dueAt },
    );
    return op.record({ version });
  },
});
