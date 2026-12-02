import { formatSaleQuantity } from "../catalog/saleQuantity";
import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  bagInputValidator,
  type BagInput,
  type BagResolvedItem,
} from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { productCanAppearInSale, supportsInternalSupplies } from "../catalog/productClassContracts";
import { effectiveUnitPrices } from "../catalog/unitProductPrices";
import { isOptionCommerciallySellable } from "../catalog/helpers";
import { authorize, event, operation } from "./presencialUtils";
import {
  configuredItemFields,
  configuredOrderTotal,
  resolveConfiguredItems,
} from "./configuredItems";
import {
  changeItemQuantity,
  removeOrderItem,
  confirmOpenOrder,
  cancelOrder,
} from "./pedidos";
import { cartItemRevision, stableCartValue } from "./cartContracts";
import { operationalLinePatch } from "./lineEdits";
import { financialRecord } from "../operations/financeHelpers";
import { isOpenOrderDraft } from "./orderDraft";

const access = {
  credential: v.string(),
  unit: v.string(),
  pedidoId: v.id("pedidos"),
};
const write = { ...access, requestId: v.string() };
async function orderData(
  ctx: QueryCtx,
  args: { unit: string; pedidoId: Id<"pedidos"> },
  editable = false,
) {
  const pedido = await ctx.db.get(args.pedidoId);
  if (
    !pedido ||
    pedido.unit !== args.unit ||
    pedido.presencialComandaId ||
    (editable && !["aberto", "reaberto"].includes(pedido.status))
  )
    throw new ConvexError("client_unavailable");
  const all = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", pedido._id))
    .collect();
  if (all.some((item) => item.unit !== args.unit))
    throw new ConvexError("client_unavailable");
  const itens = all.filter((item) => item.statusEntidade === "ativo");
  if (editable && itens.some((item) => item.presencialSentAt !== undefined))
    throw new ConvexError("mesas_registered");
  return { pedido, itens };
}
export const detail = query({
  args: access,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return orderData(ctx, args);
  },
});

/** Resolve the factual editor without creating or changing the draft. */
export const resumeTarget = query({
  args: access,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const order = await ctx.db.get(args.pedidoId);
    if (
      !order ||
      order.unit !== args.unit ||
      !(await isOpenOrderDraft(ctx, order))
    )
      throw new ConvexError("client_unavailable");
    if (order.presencialComandaId) {
      const account = await ctx.db.get(order.presencialComandaId);
      if (
        !account ||
        account.unit !== args.unit ||
        account.pedidoId !== order._id ||
        account.state !== "aberta" ||
        account.released
      )
        throw new ConvexError("client_unavailable");
      return {
        kind: "table" as const,
        comandaId: account._id,
        tableKey: account.tableKey,
        pedidoId: order._id,
      };
    }
    return {
      kind: "pdv" as const,
      pedidoId: order._id,
      numero: order.numero,
      canalOrigem: order.canalOrigem,
      modalidade: order.modalidadeAtendimento,
    };
  },
});

function configuredScope(
  metadata?: Record<string, string>,
  rules?: Record<string, string>,
) {
  for (const record of [metadata, rules])
    for (const key of ["pizzaAddonScope", "pizzaScope", "scope", "escopo"]) {
      const value = (record?.[key] ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f\s_-]+/g, "")
        .toLowerCase();
      if (["flavor1", "metade1", "half1", "sabor1"].includes(value))
        return "flavor1";
      if (["flavor2", "metade2", "half2", "sabor2"].includes(value))
        return "flavor2";
      if (["global", "pizza", "pizzainteira", "wholepizza"].includes(value))
        return "global";
    }
  return null;
}
export async function inputForItem(
  ctx: QueryCtx,
  row: Pick<Doc<"itensPedido">, "configurationSnapshot" | "quantidade">,
): Promise<BagInput> {
  const item = row.configurationSnapshot;
  if (!item) throw new ConvexError("bag_unmapped_flavors");
  let legacySizeIndex: number | null = null;
  if (item.legacySizeLabel) {
    const product = await ctx.db.get(item.productId);
    const index =
      product?.sizes?.findIndex(
        (size) => size.label === item.legacySizeLabel,
      ) ?? -1;
    if (index < 0) throw new ConvexError("bag_option_unavailable");
    legacySizeIndex = index;
  }
  const links =
    item.pizza?.flavors.length === 2
      ? await ctx.db
          .query("productComplementGroups")
          .withIndex("by_product", (q) => q.eq("productId", item.productId))
          .collect()
      : [];
  let explicitHalf = false;
  for (const link of links.filter((link) => link.active)) {
    const group = await ctx.db.get(link.groupId);
    if (!group?.active || link.rules?.interactionType === "removal") continue;
    const items = await ctx.db
      .query("complementItems")
      .withIndex("by_group_active_order", (q) =>
        q.eq("groupId", group._id).eq("active", true),
      )
      .collect();
    if (
      items.some((part) =>
        ["flavor1", "flavor2"].includes(
          configuredScope(part.metadata, link.rules) ?? "",
        ),
      )
    )
      explicitHalf = true;
  }
  return {
    itemKey: item.itemKey,
    productKey: item.productKey,
    quantity: row.quantidade,
    optionKey: item.option?.key ?? null,
    legacySizeIndex,
    complements: item.complements.map((part) => ({
      key:
        item.pizza?.flavors.length === 2 &&
        !explicitHalf &&
        part.operation === "addition" &&
        ["flavor1", "flavor2"].includes(part.scope)
          ? `${part.scope}:${part.itemKey}`
          : part.itemKey,
      quantity: part.quantity,
    })),
    upgradeKey: item.upgrade?.key ?? null,
    note: item.note,
    expectedUnitCents: item.unitCents,
    pizza: item.pizza
      ? {
          mode: item.pizza.flavors.length === 2 ? "double" : "single",
          size: item.pizza.size,
          flavorKeys: item.pizza.flavors.map((flavor) => flavor.key),
          borderKey: item.pizza.border?.key ?? null,
          removed: {
            flavor1: item.pizza.flavors[0].removals.map((part) => part.name),
            flavor2:
              item.pizza.flavors[1]?.removals.map((part) => part.name) ?? [],
          },
          previewComplements: [],
        }
      : null,
  };
}
export const draft = query({
  args: { ...access, itemId: v.id("itensPedido") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const data = await orderData(ctx, args, true);
    const item = data.itens.find((row) => row._id === args.itemId);
    if (!item) throw new ConvexError("client_unavailable");
    return {
      item,
      revision: cartItemRevision(item),
      input: await inputForItem(ctx, item),
    };
  },
});

async function reviewData(
  ctx: QueryCtx,
  args: { unit: string; pedidoId: Id<"pedidos"> },
) {
  const data = await orderData(ctx, args);
  const allowSupplies = supportsInternalSupplies(data.pedido);
  const issues: { itemId: Id<"itensPedido">; name: string }[] = [],
    conditions: unknown[] = [];
  for (const row of data.itens) {
    try {
      if (row.configurationSnapshot) {
        const current = await resolveOperationalItem(
          ctx,
          await inputForItem(ctx, row),
          args.unit,
          allowSupplies,
        );
        conditions.push(current);
        if (
          stableCartValue(current) !==
          stableCartValue(row.configurationSnapshot)
        )
          issues.push({ itemId: row._id, name: row.nomeProdutoSnapshot });
      } else {
        // Legacy choices remain recorded; do not manufacture missing customizations.
        const master = await ctx.db.get(row.produtoId),
          category = master ? await ctx.db.get(master.categoryId) : null;
        const availability = await ctx.db
          .query("productUnitAvailability")
          .withIndex("by_product_unit", (q) =>
            q.eq("productId", row.produtoId).eq("unit", args.unit),
          )
          .collect();
        const selected = row.catalogSnapshot?.selectedOption;
        const originalOption = selected?.optionId
          ? await ctx.db.get(selected.optionId)
          : null;
        const prices = master ? await effectiveUnitPrices(ctx, args.unit, master, originalOption ? [originalOption] : []) : null;
        const product = prices?.product, option = prices?.options[0];
        conditions.push({ product, category, availability, option });
        const selectedPriceChanged =
          selected &&
          (!option ||
            !isOptionCommerciallySellable(option) ||
            option.price !== selected.price);
        const recordedBaseChanged =
          !selected &&
          !row.catalogSnapshot?.pizzaConfiguration &&
          product &&
          (product.priceStatus === "confirmado"
            ? product.basePrice
            : product.price) !== row.precoProdutoSnapshot;
        if (
          !product?.active ||
          !productCanAppearInSale(product, allowSupplies) ||
          !category?.active ||
          availability.some(
            (a) => a.active && (!a.available || a.temporarilyUnavailable),
          ) ||
          selectedPriceChanged ||
          recordedBaseChanged ||
          (!selected &&
            !row.catalogSnapshot?.pizzaConfiguration &&
            product.priceStatus &&
            product.priceStatus !== "confirmado")
        )
          issues.push({ itemId: row._id, name: row.nomeProdutoSnapshot });
      }
    } catch (error) {
      if (!(error instanceof ConvexError)) throw error;
      issues.push({ itemId: row._id, name: row.nomeProdutoSnapshot });
      conditions.push(String(error.data));
    }
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      stableCartValue({
        order: data.pedido,
        items: data.itens.map(cartItemRevision),
        conditions,
        issues,
      }),
    ),
  );
  return {
    ...data,
    issues,
    hash: Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  };
}
export const review = query({
  args: access,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return reviewData(ctx, args);
  },
});
async function editableItem(
  ctx: QueryCtx,
  args: {
    unit: string;
    pedidoId: Id<"pedidos">;
    itemId: Id<"itensPedido">;
    expectedRevision: string;
  },
) {
  const data = await orderData(ctx, args, true),
    item = data.itens.find((row) => row._id === args.itemId);
  if (!item) throw new ConvexError("client_unavailable");
  if (cartItemRevision(item) !== args.expectedRevision)
    throw new ConvexError("mesas_conflict");
  const financial = await financialRecord(ctx, args.unit, {
    kind: "presencial",
    pedidoId: data.pedido._id,
  });
  if (financial?.receipt || financial?.saleId)
    throw new ConvexError("mesas_closed");
  return { ...data, item };
}
const itemWrite = {
  ...write,
  itemId: v.id("itensPedido"),
  expectedRevision: v.string(),
};
export const previewEdit = query({
  args: {
    ...access,
    itemId: v.id("itensPedido"),
    expectedRevision: v.string(),
    input: bagInputValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const { pedido, item } = await editableItem(ctx, args);
    if (
      !item.configurationSnapshot ||
      args.input.itemKey !== item.configurationSnapshot.itemKey
    )
      throw new ConvexError("bag_unmapped_flavors");
    const [resolved] = await resolveConfiguredItems(
      ctx,
      [args.input],
      args.unit,
      supportsInternalSupplies(pedido),
    );
    return {
      item: {
        ...item,
        ...configuredItemFields(pedido, resolved),
        dataAdicionado: item.dataAdicionado,
      },
      revision: cartItemRevision(item),
    };
  },
});

/** Save the reviewed draft as one transaction; individual editors do not commit it. */
export const saveReviewEdits = mutation({
  args: {
    ...write,
    expectedItems: v.array(
      v.object({ itemId: v.id("itensPedido"), revision: v.string() }),
    ),
    changes: v.array(
      v.object({
        itemId: v.id("itensPedido"),
        quantity: v.number(),
        note: v.string(),
        input: v.optional(bagInputValidator),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const op = await operation(ctx, args, actor, "pdv_revisao_editada");
    if (op.previous) return reviewData(ctx, args);
    const { pedido, itens } = await orderData(ctx, args, true);
    const rows = new Map(itens.map((item) => [item._id, item]));
    if (
      !args.changes.length ||
      args.changes.length > 100 ||
      new Set(args.changes.map((change) => change.itemId)).size !==
        args.changes.length ||
      args.changes.some((change) => !rows.has(change.itemId))
    )
      throw new ConvexError("bag_invalid_items");
    if (
      args.expectedItems.length !== itens.length ||
      new Set(args.expectedItems.map((item) => item.itemId)).size !==
        itens.length ||
      args.expectedItems.some(
        (expected) =>
          !rows.has(expected.itemId) ||
          cartItemRevision(rows.get(expected.itemId)!) !== expected.revision,
      )
    )
      throw new ConvexError("mesas_conflict");
    const financial = await financialRecord(ctx, args.unit, {
      kind: "presencial",
      pedidoId: pedido._id,
    });
    if (financial?.receipt || financial?.saleId)
      throw new ConvexError("mesas_closed");
    if (
      itens.every(
        (item) =>
          args.changes.find((change) => change.itemId === item._id)
            ?.quantity === 0,
      )
    )
      throw new ConvexError("bag_invalid_items");
    const prepared: {
      item: Doc<"itensPedido">;
      change: (typeof args.changes)[number];
      resolved?: BagResolvedItem;
    }[] = [];
    for (const change of args.changes) {
      const item = rows.get(change.itemId)!;
      if (change.input && change.quantity !== 0) {
        if (
          !item.configurationSnapshot ||
          change.input.itemKey !== item.configurationSnapshot.itemKey
        )
          throw new ConvexError("bag_unmapped_flavors");
        if (
          change.input.quantity !== change.quantity ||
          change.input.note !== change.note
        )
          throw new ConvexError("bag_invalid_items");
        const [resolved] = await resolveConfiguredItems(
          ctx,
          [change.input],
          args.unit,
          supportsInternalSupplies(pedido),
        );
        prepared.push({ item, change, resolved });
      } else {
        if (change.quantity !== 0)
          operationalLinePatch(item, change.quantity, change.note);
        prepared.push({ item, change });
      }
    }
    for (const { item, change, resolved } of prepared) {
      const beforeTotal = (await ctx.db.get(pedido._id))!.totalLiquido;
      const patch =
        change.quantity === 0
          ? { statusEntidade: "cancelado" as const }
          : resolved
            ? {
                ...configuredItemFields(pedido, resolved),
                dataAdicionado: item.dataAdicionado,
              }
            : operationalLinePatch(item, change.quantity, change.note);
      await ctx.db.patch(item._id, patch);
      await configuredOrderTotal(ctx, pedido);
      await event(
        ctx,
        pedido,
        actor,
        change.quantity === 0 ? "item_removido" : "item_alterado",
        resolved
          ? {
              itemId: item._id,
              before: item.configurationSnapshot,
              after: resolved,
            }
          : {
              itemId: item._id,
              screen: "PDV",
              summary:
                change.quantity === 0
                  ? `Retirou ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} ${item.nomeProdutoSnapshot}`
                  : item.quantidade !== change.quantity
                    ? `${item.nomeProdutoSnapshot} · ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} → ${formatSaleQuantity(change.quantity, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)}${change.note.trim() ? ` · ${change.note.trim()}` : ""}`
                    : `Observação atualizada · ${item.nomeProdutoSnapshot}${change.note.trim() ? ` · ${change.note.trim()}` : ""}`,
              before: item,
              after: { ...item, ...patch },
              previousTotalCents: Math.round(beforeTotal * 100),
              totalCents: Math.round(
                (await ctx.db.get(pedido._id))!.totalLiquido * 100,
              ),
            },
      );
    }
    const updated = await reviewData(ctx, args);
    await op.record({ version: 1 }, itens, updated.itens);
    return updated;
  },
});
export const updateLine = mutation({
  args: { ...itemWrite, quantity: v.number(), note: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_linha_editada");
    if (op.previous) return op.previous;
    const { pedido, item } = await editableItem(ctx, args);
    const financial = await financialRecord(ctx, args.unit, {
      kind: "presencial",
      pedidoId: pedido._id,
    });
    if (financial?.receipt || financial?.saleId)
      throw new ConvexError("mesas_closed");
    const beforeTotal = pedido.totalLiquido;
    const patch =
      args.quantity === 0
        ? { statusEntidade: "cancelado" as const }
        : operationalLinePatch(item, args.quantity, args.note);
    await ctx.db.patch(item._id, patch);
    await configuredOrderTotal(ctx, pedido);
    const after = await ctx.db.get(pedido._id);
    await event(
      ctx,
      pedido,
      actor,
      args.quantity === 0 ? "item_removido" : "item_alterado",
      {
        itemId: item._id,
        screen: "PDV",
        summary:
          args.quantity === 0
            ? `Retirou ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} ${item.nomeProdutoSnapshot}`
            : item.quantidade !== args.quantity
              ? `${item.nomeProdutoSnapshot} · ${formatSaleQuantity(item.quantidade, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)} → ${formatSaleQuantity(args.quantity, item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit)}${args.note.trim() ? ` · ${args.note.trim()}` : ""}`
              : `Observação atualizada · ${item.nomeProdutoSnapshot}${args.note.trim() ? ` · ${args.note.trim()}` : ""}`,
        before: item,
        after: { ...item, ...patch },
        previousTotalCents: Math.round(beforeTotal * 100),
        totalCents: Math.round((after?.totalLiquido ?? beforeTotal) * 100),
      },
    );
    return op.record({ version: 1 }, item, await ctx.db.get(item._id));
  },
});
export const edit = mutation({
  args: { ...itemWrite, input: bagInputValidator },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_item_editado");
    if (op.previous) return op.previous;
    const { pedido, item } = await editableItem(ctx, args);
    if (!item.configurationSnapshot)
      throw new ConvexError("bag_unmapped_flavors");
    const [resolved] = await resolveConfiguredItems(
      ctx,
      [args.input],
      args.unit,
      supportsInternalSupplies(pedido),
    );
    await ctx.db.patch(item._id, {
      ...configuredItemFields(pedido, resolved),
      dataAdicionado: item.dataAdicionado,
    });
    await configuredOrderTotal(ctx, pedido);
    await event(ctx, pedido, actor, "item_alterado", {
      itemId: item._id,
      before: item.configurationSnapshot,
      after: resolved,
    });
    return op.record({ version: 1 }, item, resolved);
  },
});
export const quantity = mutation({
  args: { ...itemWrite, quantity: v.number() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_quantidade_alterada");
    if (op.previous) return op.previous;
    const { item } = await editableItem(ctx, args);
    await changeItemQuantity(ctx, {
      itemId: item._id,
      operadorId: actor._id,
      novaQuantidade: args.quantity,
    });
    return op.record({ version: 1 }, item, await ctx.db.get(item._id));
  },
});
export const remove = mutation({
  args: itemWrite,
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_item_removido");
    if (op.previous) return op.previous;
    const { item } = await editableItem(ctx, args);
    await removeOrderItem(ctx, { itemId: item._id, operadorId: actor._id });
    return op.record({ version: 1 }, item, await ctx.db.get(item._id));
  },
});
export const confirm = mutation({
  args: { ...write, expectedReviewHash: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_pedido_confirmado");
    if (op.previous) return op.previous;
    await orderData(ctx, args, true);
    const data = await reviewData(ctx, args);
    if (
      !data.itens.length ||
      data.issues.length ||
      data.hash !== args.expectedReviewHash
    )
      throw new ConvexError("bag_review_required");
    if (
      data.pedido.modalidadeAtendimento === "delivery" &&
      (!data.pedido.clienteNomeSnapshot?.trim() ||
        !data.pedido.clienteTelefoneSnapshot?.trim() ||
        !data.pedido.enderecoEntrega?.logradouro?.trim())
    )
      throw new ConvexError("invalid_customer_data");
    await confirmOpenOrder(ctx, {
      pedidoId: data.pedido._id,
      operadorId: actor._id,
      credential: args.credential,
    });
    return op.record(
      { version: 1 },
      { reviewHash: data.hash },
      { status: (await ctx.db.get(data.pedido._id))?.status },
    );
  },
});
export const cancel = mutation({
  args: { ...write, expectedState: v.string(), reason: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "pdv_pedido_cancelado");
    if (op.previous) return op.previous;
    const data = await orderData(ctx, args, true);
    if (
      stableCartValue({
        pedido: data.pedido,
        itens: data.itens.map(cartItemRevision),
      }) !== args.expectedState
    )
      throw new ConvexError("mesas_conflict");
    if (!args.reason.trim()) throw new ConvexError("client_reason_required");
    await cancelOrder(ctx, {
      pedidoId: data.pedido._id,
      operadorId: actor._id,
      motivoCancelamento: args.reason,
    });
    return op.record({ version: 1 }, data.pedido, {
      status: "cancelado",
      reason: args.reason,
    });
  },
});
