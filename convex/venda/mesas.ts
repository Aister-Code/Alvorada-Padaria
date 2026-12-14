import { formatSaleQuantity } from "../catalog/saleQuantity";
import { isManagerRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { authorize, operation, checkVersion, event } from "./presencialUtils";
import { enqueuePresencialItems } from "./presencialPreparation";
import { auditClient } from "../clients/registry";
import { financialRecord } from "../operations/financeHelpers";
import { operationalLinePatch } from "./lineEdits";
import { resolverSnapshotCatalogo } from "./pedidos";
import { bagInputValidator } from "../catalog/bagContracts";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import {
  insertConfiguredItems,
  resolveConfiguredItems,
} from "./configuredItems";

type Scope = { credential: string; unit: string };
const access = { credential: v.string(), unit: v.string() };
const write = { ...access, requestId: v.string() };
export const tableKeys = [
  ...Array.from(
    { length: 20 },
    (_, i) => `salao:${String(i + 1).padStart(2, "0")}`,
  ),
  ...Array.from(
    { length: 50 },
    (_, i) => `calcada:${String(i + 1).padStart(2, "0")}`,
  ),
];
export async function settings(ctx: QueryCtx | MutationCtx, unit: string) {
  return ctx.db
    .query("presencialTableSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
}
export async function comandas(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  search?: string,
) {
  const orders = (
    await Promise.all(
      [
        "aberto",
        "reaberto",
        "enviado_producao",
        "em_producao",
        "pronto",
        "entregue",
      ].map((status) =>
        ctx.db
          .query("pedidos")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", unit).eq("status", status),
          )
          .collect(),
      ),
    )
  ).flat();
  const result = [];
  for (const order of orders) {
    if (!order.presencialComandaId) continue;
    if (
      !(await orderMatchesSearch(
        ctx,
        unit,
        { kind: "presencial", pedidoId: order._id },
        search,
      ))
    )
      continue;
    const comanda = await ctx.db.get(order.presencialComandaId);
    if (
      comanda &&
      comanda.unit === unit &&
      comanda.pedidoId === order._id &&
      comanda.state !== "cancelada" &&
      !comanda.released &&
      order.unit === unit &&
      order.presencialComandaId === comanda._id &&
      !["pago", "cancelado"].includes(order.status)
    )
      result.push({
        id: comanda._id,
        tableKey: comanda.tableKey,
        state: comanda.state,
        pedidoId: order._id,
        numero: order.numero,
        cliente: order.clienteNomeSnapshot,
        total: order.totalLiquido,
        ...(await operationalCardProjection(ctx, unit, {
          kind: "presencial",
          pedidoId: order._id,
        })),
      });
  }
  return result;
}
async function getComanda(
  ctx: QueryCtx | MutationCtx,
  args: Scope & { comandaId: Id<"presencialComandas"> },
) {
  const comanda = await ctx.db.get(args.comandaId);
  if (!comanda || comanda.unit !== args.unit)
    throw new ConvexError("client_unavailable");
  const order = await ctx.db.get(comanda.pedidoId);
  if (
    !order ||
    order.unit !== args.unit ||
    order.presencialComandaId !== comanda._id
  )
    throw new ConvexError("client_unavailable");
  return { comanda, order };
}
function editable(comanda: Doc<"presencialComandas">, order: Doc<"pedidos">) {
  if (
    comanda.state !== "aberta" ||
    order.adjustmentCancelled ||
    comanda.released ||
    ["pago", "cancelado"].includes(order.status)
  )
    throw new ConvexError("mesas_closed");
}
async function items(ctx: QueryCtx | MutationCtx, order: Doc<"pedidos">) {
  const rows = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  if (rows.some((item) => item.unit !== order.unit))
    throw new ConvexError("client_unavailable");
  return rows;
}
async function total(ctx: MutationCtx, order: Doc<"pedidos">) {
  const amount = (await items(ctx, order))
    .filter((item) => item.statusEntidade === "ativo")
    .reduce((sum, item) => sum + item.subtotal, 0);
  await ctx.db.patch(order._id, {
    totalBruto: amount,
    totalLiquido: Math.max(0, amount - (order.desconto ?? 0)),
  });
}

export const tables = query({
  args: { ...access, search: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const config = await settings(ctx, args.unit);
    return {
      version: config?.version ?? 0,
      activeKeys: config?.activeKeys ?? [],
      groups: config?.groups ?? [],
      tableKeys,
      comandas: await comandas(ctx, args.unit, args.search),
    };
  },
});

export const saveSettings = mutation({
  args: {
    ...write,
    expectedVersion: v.number(),
    activeKeys: v.array(v.string()),
    groups: v.array(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "mesas_configuradas");
    if (op.previous) return op.previous;
    const config = await settings(ctx, args.unit);
    checkVersion(config?.version ?? 0, args.expectedVersion);
    const active = new Set(args.activeKeys),
      used = new Set<string>();
    if (
      !isManagerRole(actor.role) &&
      JSON.stringify([...active].sort()) !==
        JSON.stringify([...(config?.activeKeys ?? [])].sort())
    )
      throw new ConvexError("client_forbidden");
    if (
      active.size !== args.activeKeys.length ||
      args.activeKeys.some((key) => !tableKeys.includes(key))
    )
      throw new ConvexError("mesas_invalid");
    for (const group of args.groups) {
      if (group.length < 2) throw new ConvexError("mesas_invalid");
      for (const key of group) {
        if (!active.has(key) || used.has(key))
          throw new ConvexError("mesas_invalid");
        used.add(key);
      }
    }
    if (
      (await comandas(ctx, args.unit)).some(
        (comanda) => !active.has(comanda.tableKey),
      )
    )
      throw new ConvexError("mesas_occupied");
    const after = {
      unit: args.unit,
      activeKeys: args.activeKeys,
      groups: args.groups,
      version: (config?.version ?? 0) + 1,
      updatedAt: Date.now(),
      updatedBy: actor._id,
    };
    if (config) await ctx.db.patch(config._id, after);
    else await ctx.db.insert("presencialTableSettings", after);
    return op.record(
      { version: after.version },
      config
        ? {
            activeKeys: config.activeKeys,
            groups: config.groups,
            version: config.version,
          }
        : { activeKeys: [], groups: [], version: 0 },
      {
        activeKeys: after.activeKeys,
        groups: after.groups,
        version: after.version,
      },
    );
  },
});

export const openComanda = mutation({
  args: {
    ...write,
    expectedVersion: v.number(),
    tableKey: v.string(),
    clientId: v.id("clientRegistrations"),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "comanda_aberta");
    if (op.previous) return op.previous;
    const config = await settings(ctx, args.unit);
    checkVersion(config?.version ?? 0, args.expectedVersion);
    if (
      !tableKeys.includes(args.tableKey) ||
      !config?.activeKeys.includes(args.tableKey)
    )
      throw new ConvexError("mesas_inactive");
    const client = await ctx.db.get(args.clientId);
    if (!client || (client.kind !== "general" && client.unit !== args.unit))
      throw new ConvexError("client_unavailable");
    const last = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_numero", (q) => q.eq("unit", args.unit))
      .order("desc")
      .first();
    const next = last ? Number(last.numero) + 1 : 1;
    if (!Number.isSafeInteger(next) || next < 1)
      throw new ConvexError("client_unavailable");
    const numero = String(next).padStart(6, "0"),
      [area, number] = args.tableKey.split(":"),
      now = new Date().toISOString();
    const pedidoId = await ctx.db.insert("pedidos", {
      numero,
      unit: args.unit,
      canalOrigem: "garcom",
      modalidadeAtendimento: "mesa",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor._id,
      operadorAberturaNomeSnapshot: actor.name,
      clientRegistrationId: client._id,
      clienteId: client.legacyClientId,
      clienteNomeSnapshot: client.name,
      mesaId: `${args.unit}:${args.tableKey}`,
      mesaAreaSnapshot: area as "salao" | "calcada",
      mesaNumeroSnapshot: Number(number),
      totalBruto: 0,
      totalLiquido: 0,
      dataAbertura: now,
    });
    const comandaId = await ctx.db.insert("presencialComandas", {
      unit: args.unit,
      tableKey: args.tableKey,
      pedidoId,
      state: "aberta",
      version: 1,
      currentRound: 1,
    });
    await ctx.db.patch(pedidoId, { presencialComandaId: comandaId });
    await event(ctx, (await ctx.db.get(pedidoId))!, actor, "pedido_criado", {
      mesa: args.tableKey,
      comandaId,
    });
    await auditClient(
      ctx,
      client,
      "client_selected_for_order",
      { kind: "operator", id: actor.operatorId, baseRole: actor.role },
      `Pedido ${numero}`,
    );
    return op.record({ version: 1, comandaId }, undefined, {
      pedidoId,
      tableKey: args.tableKey,
      clientId: client._id,
    });
  },
});

export const detail = query({
  args: { ...access, comandaId: v.id("presencialComandas") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const { comanda, order } = await getComanda(ctx, args);
    const rounds = await ctx.db
      .query("presencialRounds")
      .withIndex("by_comanda", (q) => q.eq("comandaId", comanda._id))
      .collect();
    if (rounds.some((round) => round.unit !== args.unit))
      throw new ConvexError("client_unavailable");
    const consumption = await items(ctx, order);
    const financial = await financialRecord(ctx, args.unit, {
      kind: "presencial",
      pedidoId: order._id,
    });
    return {
      id: comanda._id,
      tableKey: comanda.tableKey,
      version: comanda.version,
      state: comanda.state,
      currentRound: comanda.currentRound,
      pedidoId: order._id,
      numero: order.numero,
      cliente: order.clienteNomeSnapshot,
      total: order.totalLiquido,
      orderStatus: order.status,
      cancelled: Boolean(order.adjustmentCancelled),
      released: comanda.released ?? null,
      paymentReceived: Boolean(financial?.receipt),
      paymentClosed: Boolean(financial?.saleId || financial?.finalized),
      emptyCloseEligible:
        comanda.state === "aberta" &&
        !order.adjustmentCancelled &&
        !comanda.released &&
        !["pago", "cancelado"].includes(order.status) &&
        !financial?.receipt &&
        !financial?.saleId &&
        !consumption.some((item) => item.statusEntidade === "ativo"),
      rounds: rounds.map((round) => ({
        id: round._id,
        number: round.number,
        registeredAt: round.registeredAt,
      })),
      items: consumption.map((item) => ({
        id: item._id,
        nome: item.nomeProdutoSnapshot,
        quantidade: item.quantidade,
        preco: item.precoProdutoSnapshot,
        subtotal: item.subtotal,
        status: item.statusEntidade,
        roundId: item.presencialRoundId,
        snapshot: item.catalogSnapshot,
        configuration: item.configurationSnapshot,
        observacao: item.observacaoItem,
      })),
    };
  },
});

export const addItem = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
    productId: v.id("products"),
    optionId: v.optional(v.id("productOptions")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "item_adicionado");
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    editable(comanda, order);
    const product = await ctx.db.get(args.productId),
      category = product ? await ctx.db.get(product.categoryId) : null;
    if (!product?.active || !category?.active)
      throw new ConvexError("mesas_price");
    if ((args.note?.length ?? 0) > 500) throw new ConvexError("mesas_invalid");
    const resolved = product.documentKey
      ? await resolverSnapshotCatalogo(ctx, {
          pedidoId: order._id,
          produtoId: product._id,
          quantidade: 1,
          observacaoItem: args.note,
          selections: { selectedOptionId: args.optionId },
        })
      : null;
    if (
      !resolved &&
      (args.optionId ||
        product.hasSizes ||
        product.price === undefined ||
        !Number.isFinite(product.price) ||
        product.price < 0 ||
        (product.priceStatus !== undefined &&
          product.priceStatus !== "confirmado"))
    )
      throw new ConvexError("mesas_price");
    const price = resolved?.unitPrice ?? product.price!;
    if (!Number.isFinite(price) || price < 0)
      throw new ConvexError("mesas_price");
    const round = await ctx.db
      .query("presencialRounds")
      .withIndex("by_comanda", (q) =>
        q.eq("comandaId", comanda._id).eq("number", comanda.currentRound),
      )
      .unique();
    if (round?.registeredAt !== undefined)
      throw new ConvexError("mesas_conflict");
    const roundId =
      round?._id ??
      (await ctx.db.insert("presencialRounds", {
        unit: args.unit,
        comandaId: comanda._id,
        number: comanda.currentRound,
      }));
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId: order._id,
      unit: args.unit,
      produtoId: product._id,
      nomeProdutoSnapshot: product.name,
      categoriaProdutoSnapshot: category.name,
      quantidade: 1,
      precoProdutoSnapshot: price,
      subtotal: resolved?.itemTotal ?? price,
      catalogSnapshot: resolved?.catalogSnapshot,
      observacaoItem: args.note?.trim() || undefined,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      presencialRoundId: roundId,
    });
    await total(ctx, order);
    await ctx.db.patch(comanda._id, { version: comanda.version + 1 });
    await event(ctx, order, actor, "item_adicionado", {
      itemId,
      rodada: comanda.currentRound,
    });
    return op.record({ version: comanda.version + 1, comandaId: comanda._id });
  },
});

export const addConfiguredItems = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
    items: v.array(bagInputValidator),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "itens_configurados_adicionados");
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    editable(comanda, order);
    const resolved = await resolveConfiguredItems(ctx, args.items, args.unit);
    const round = await ctx.db
      .query("presencialRounds")
      .withIndex("by_comanda", (q) =>
        q.eq("comandaId", comanda._id).eq("number", comanda.currentRound),
      )
      .unique();
    if (round?.registeredAt !== undefined)
      throw new ConvexError("mesas_conflict");
    const roundId =
      round?._id ??
      (await ctx.db.insert("presencialRounds", {
        unit: args.unit,
        comandaId: comanda._id,
        number: comanda.currentRound,
      }));
    const itemIds = await insertConfiguredItems(ctx, order, resolved, roundId);
    await total(ctx, order);
    await ctx.db.patch(comanda._id, { version: comanda.version + 1 });
    await event(ctx, order, actor, "item_adicionado", {
      itemIds,
      rodada: comanda.currentRound,
      configuration: resolved,
    });
    return op.record(
      { version: comanda.version + 1, comandaId: comanda._id },
      { version: comanda.version },
      { itemIds },
    );
  },
});

export const updateLine = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
    itemId: v.id("itensPedido"),
    quantity: v.number(),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "linha_editada");
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    editable(comanda, order);
    const financial = await financialRecord(ctx, args.unit, {
      kind: "presencial",
      pedidoId: order._id,
    });
    if (financial?.receipt || financial?.saleId)
      throw new ConvexError("mesas_closed");
    const item = await ctx.db.get(args.itemId),
      round = item?.presencialRoundId
        ? await ctx.db.get(item.presencialRoundId)
        : null;
    if (
      !item ||
      item.pedidoId !== order._id ||
      item.unit !== args.unit ||
      item.statusEntidade !== "ativo" ||
      item.presencialSentAt !== undefined ||
      !round ||
      round.unit !== args.unit ||
      round.comandaId !== comanda._id ||
      round.number !== comanda.currentRound ||
      round.registeredAt !== undefined
    )
      throw new ConvexError("mesas_registered");
    const patch =
      args.quantity === 0
        ? { statusEntidade: "cancelado" as const }
        : operationalLinePatch(item, args.quantity, args.note);
    await ctx.db.patch(item._id, patch);
    await total(ctx, order);
    await ctx.db.patch(comanda._id, { version: comanda.version + 1 });
    await event(
      ctx,
      order,
      actor,
      args.quantity === 0 ? "item_removido" : "item_alterado",
      {
        itemId: item._id,
        screen: "Mesas",
        summary:
          args.quantity === 0
            ? `Retirou ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} ${item.nomeProdutoSnapshot}`
            : item.quantidade !== args.quantity
              ? `${item.nomeProdutoSnapshot} · ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} → ${formatSaleQuantity(args.quantity, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)}${args.note.trim() ? ` · ${args.note.trim()}` : ""}`
              : `Observação atualizada · ${item.nomeProdutoSnapshot}${args.note.trim() ? ` · ${args.note.trim()}` : ""}`,
        before: item,
        after: { ...item, ...patch },
        previousTotalCents: Math.round(order.totalLiquido * 100),
        totalCents: Math.round(
          ((await ctx.db.get(order._id))?.totalLiquido ?? order.totalLiquido) *
            100,
        ),
      },
    );
    return op.record({ version: comanda.version + 1, comandaId: comanda._id });
  },
});

export const setQuantity = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
    itemId: v.id("itensPedido"),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "quantidade_alterada");
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    editable(comanda, order);
    if (!Number.isSafeInteger(args.quantity) || args.quantity < 0)
      throw new ConvexError("mesas_invalid");
    const item = await ctx.db.get(args.itemId),
      round = item?.presencialRoundId
        ? await ctx.db.get(item.presencialRoundId)
        : null;
    if (
      !item ||
      item.pedidoId !== order._id ||
      item.unit !== args.unit ||
      item.statusEntidade !== "ativo" ||
      !round ||
      round.unit !== args.unit ||
      round.comandaId !== comanda._id ||
      round.number !== comanda.currentRound ||
      round.registeredAt !== undefined
    )
      throw new ConvexError("mesas_registered");
    const quantity = args.quantity,
      subtotal = item.configurationSnapshot
        ? (item.configurationSnapshot.unitCents * quantity) / 100
        : item.precoProdutoSnapshot * quantity;
    if (!Number.isFinite(subtotal)) throw new ConvexError("mesas_invalid");
    await ctx.db.patch(
      item._id,
      quantity === 0
        ? { statusEntidade: "cancelado" }
        : {
            quantidade: quantity,
            subtotal,
            catalogSnapshot: item.catalogSnapshot
              ? { ...item.catalogSnapshot, quantity, itemTotal: subtotal }
              : undefined,
            configurationSnapshot: item.configurationSnapshot
              ? {
                  ...item.configurationSnapshot,
                  quantity,
                  totalCents: item.configurationSnapshot.unitCents * quantity,
                }
              : undefined,
          },
    );
    await total(ctx, order);
    await ctx.db.patch(comanda._id, { version: comanda.version + 1 });
    await event(
      ctx,
      order,
      actor,
      quantity === 0 ? "item_removido" : "item_alterado",
      { itemId: item._id, antes: item.quantidade, depois: quantity },
    );
    return op.record({ version: comanda.version + 1, comandaId: comanda._id });
  },
});

export const registerRound = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "rodada_registrada");
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    editable(comanda, order);
    const round = await ctx.db
      .query("presencialRounds")
      .withIndex("by_comanda", (q) =>
        q.eq("comandaId", comanda._id).eq("number", comanda.currentRound),
      )
      .unique();
    if (
      !round ||
      round.unit !== args.unit ||
      round.registeredAt !== undefined ||
      !(await items(ctx, order)).some(
        (item) =>
          item.presencialRoundId === round._id &&
          item.statusEntidade === "ativo",
      )
    )
      throw new ConvexError("mesas_empty_round");
    const selected = (await items(ctx, order))
      .filter(
        (item) =>
          item.presencialRoundId === round._id &&
          item.statusEntidade === "ativo",
      )
      .map((item) => item._id);
    await enqueuePresencialItems(ctx, order, actor, selected);
    await ctx.db.patch(round._id, {
      registeredAt: Date.now(),
      registeredBy: actor._id,
    });
    await ctx.db.patch(comanda._id, {
      version: comanda.version + 1,
      currentRound: comanda.currentRound + 1,
    });
    await event(ctx, order, actor, "rodada_registrada", {
      rodada: round.number,
      roundId: round._id,
    });
    return op.record({ version: comanda.version + 1, comandaId: comanda._id });
  },
});

export const changeState = mutation({
  args: {
    ...write,
    comandaId: v.id("presencialComandas"),
    expectedVersion: v.number(),
    state: v.union(
      v.literal("aberta"),
      v.literal("fechamento"),
      v.literal("cancelada"),
    ),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, `comanda_${args.state}`);
    if (op.previous) return op.previous;
    const { comanda, order } = await getComanda(ctx, args);
    checkVersion(comanda.version, args.expectedVersion);
    if (
      order.adjustmentCancelled ||
      comanda.state === "cancelada" ||
      comanda.released ||
      ["pago", "cancelado"].includes(order.status) ||
      args.state === comanda.state
    )
      throw new ConvexError("mesas_closed");
    const financial = await financialRecord(ctx, args.unit, {
      kind: "presencial",
      pedidoId: order._id,
    });
    if (
      financial?.saleId ||
      (financial?.receipt && args.state !== "fechamento")
    )
      throw new ConvexError("mesas_closed");
    const active = (await items(ctx, order)).filter(
      (item) => item.statusEntidade === "ativo",
    );
    if (args.state === "cancelada" && active.length)
      throw new ConvexError("mesas_not_empty");
    if (args.state === "fechamento") {
      if (!active.length) throw new ConvexError("mesas_empty_round");
      const rounds = await ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) => q.eq("comandaId", comanda._id))
        .collect();
      if (
        active.some(
          (item) =>
            !rounds.some(
              (round) =>
                round._id === item.presencialRoundId &&
                round.unit === args.unit &&
                round.registeredAt !== undefined,
            ),
        )
      )
        throw new ConvexError("mesas_draft");
    }
    await ctx.db.patch(comanda._id, {
      state: args.state,
      version: comanda.version + 1,
    });
    if (args.state === "aberta" && financial?.served) {
      const after = {
        ...financial,
        served: undefined,
        version: financial.version + 1,
        updatedAt: Date.now(),
      };
      await ctx.db.patch(financial._id, {
        served: undefined,
        version: after.version,
        updatedAt: after.updatedAt,
      });
      await ctx.db.insert("orderFinancialEvents", {
        unit: args.unit,
        orderKey: financial.orderKey,
        actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        at: after.updatedAt,
        version: after.version,
        action: "reopened",
        before: JSON.stringify(financial),
        after: JSON.stringify(after),
      });
    }
    if (args.state === "cancelada")
      await ctx.db.patch(order._id, {
        status: "cancelado",
        statusEntidade: "cancelado",
        dataCancelamento: new Date().toISOString(),
        operadorCancelamentoId: actor._id,
        operadorCancelamentoNomeSnapshot: actor.name,
        motivoCancelamento: "Comanda sem consumo",
      });
    await event(
      ctx,
      order,
      actor,
      args.state === "fechamento"
        ? "comanda_fechamento_solicitado"
        : args.state === "aberta"
          ? "comanda_retomada"
          : "comanda_fechada_sem_consumo",
      args.state === "cancelada"
        ? { comandaId: comanda._id, tableKey: comanda.tableKey }
        : undefined,
    );
    return op.record(
      { version: comanda.version + 1, comandaId: comanda._id },
      { state: comanda.state },
      { state: args.state },
    );
  },
});

export const settingsAudit = query({
  args: { ...access, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("mesas_invalid");
    const result = await ctx.db
      .query("presencialOperations")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page
        .filter((row) => row.action === "mesas_configuradas")
        .map((row) => ({
          id: row._id,
          actor: row.actorName,
          at: row.timestamp,
          before: row.before,
          after: row.after,
        })),
    };
  },
});
