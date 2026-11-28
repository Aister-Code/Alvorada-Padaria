import { printProductionOnSend } from "./productionPrints";
import { startPaperCatalogWork } from "./paperPreparationModel";
import {
  fulfillmentOptions,
  projectFulfillment,
  registerOrderAddress,
  operationalModalityLabel,
} from "./changeFulfillment";
import { clientAddressValidator } from "../clients/contracts";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import {
  changeInput,
  changedItem,
  fulfillmentChange,
  type ChangedItem,
} from "./changesContracts";
import {
  bagInputValidator,
  type BagResolvedItem,
} from "../catalog/bagContracts";
import {
  isValidSaleQuantity,
  saleTotalCents,
  type SaleUnit,
} from "../catalog/saleQuantity";
import { inputForItem } from "../venda/cart";
import { isOpenOrderDraft } from "../venda/orderDraft";
import { changeSource, effectiveReceipt } from "./changesHelpers";
import { financialRecord, syncFinancialCompletion } from "./financeHelpers";
import { netReceived } from "./financeContracts";
import { totalFunds, settlementRequired } from "./financeContracts";
import { nextRefundNotice, refundHistoryChange } from "./refundModel";
import { postAccounting } from "./accountingHelpers";
import {
  resolveConfiguredItems,
  configuredItemFields,
} from "../venda/configuredItems";
import { enqueuePresencialItems } from "../venda/presencialPreparation";
import { productionSectorFor } from "../catalog/attendanceContracts";
import { productionStationFor } from "../production/contracts";
import { conferenceForOrder, conferenceSource } from "./fulfillment";
import { activeCorrections } from "./conferenceCorrectionContracts";
import { recordCourierCorrection } from "./conferenceDivergences";
import type { Infer } from "convex/values";
import { cancellationRoute } from "./cancellationRouting";
import { mayRemoveOrderItems } from "./itemPermissions";
import type { BagInput } from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { authorize as authorizeCorrection, conferenceKey } from "./fulfillment";
import {
  correctionOrder,
  correctionTaskClosed,
  correctionTaskContext,
  taskHash,
  taskActor,
  taskOperation,
  finishTaskOperation,
  recordTaskEvent,
} from "./correctionTasks";
import { readCorrectionCoverage } from "../production/correctionCoverage";
import { attachReasonMedia } from "./reasonMedia";
import {
  directServiceContext,
  serviceChangeSummary,
} from "./operationalOrderPolicy";
import {
  reasonAttachmentIds,
  hasOperationalReason,
} from "./reasonMediaContracts";

const scope = {
  credential: v.string(),
  unit: v.literal("matriz"),
  mode: v.union(
    v.literal("atendimento"),
    v.literal("caixa"),
    v.literal("delivery"),
  ),
};
type Scope = {
  credential: string;
  unit: "matriz";
  mode: "atendimento" | "caixa" | "delivery";
};
type Ctx = QueryCtx | MutationCtx;
async function authorize(ctx: Ctx, args: Scope, ref?: BasketOrder) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !hasOperationalRole(
      session.operator,
      ["gerente", "atendente", "caixa", "delivery"],
      args.unit,
    ) ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (session.operator.role === "delivery") {
    if (
      !ref ||
      args.mode !== "delivery" ||
      (await dispatchForOrder(ctx, args.unit, ref))?.assignedTo !==
        session.operator._id
    )
      throw new ConvexError("client_forbidden");
  } else if (args.mode === "delivery" && !isManagerRole(session.operator.role))
    throw new ConvexError("client_forbidden");
  return session.operator;
}
function safe(value: number, max = 1_000_000_000) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max)
    throw new ConvexError("change_invalid");
  return value;
}
function comparable(value: unknown): string {
  return JSON.stringify(value, (_key, child) =>
    child && typeof child === "object" && !Array.isArray(child)
      ? Object.fromEntries(
          Object.entries(child).sort(([a], [b]) => a.localeCompare(b)),
        )
      : child,
  );
}
function comparableChangedItems(items: ChangedItem[]) {
  // Pre-340 pending proposals lack this factual projection. Price, quantity,
  // recipe, identity and source fingerprint still require an exact match.
  return comparable(
    items.map(({ saleUnit, ...item }) => {
      void saleUnit;
      return item;
    }),
  );
}
function comparableDraftItems(items: ChangedItem[]) {
  // The work snapshot key can differ from the persisted presencial line ID.
  // Reopening/saving identical choices is not a recipe or commercial change.
  return comparableChangedItems(
    items.map((item) => ({
      ...item,
      ...(item.configuration
        ? { configuration: { ...item.configuration, itemKey: item.key } }
        : {}),
    })),
  );
}
function reason(value: string, required = true) {
  const text = value.trim();
  if (((required || text.length > 0) && text.length < 3) || text.length > 500)
    throw new ConvexError("change_note_required");
  return text;
}
async function state(ctx: Ctx, args: Scope, order: BasketOrder) {
  const rawSource = await changeSource(ctx, args.unit, order),
    finance = await financialRecord(ctx, args.unit, order),
    dispatch = await dispatchForOrder(ctx, args.unit, order);
  const products = await Promise.all(
    rawSource.items.map(async (item) => {
      const product = await ctx.db.get(item.productId);
      return {
        product,
        category: product ? await ctx.db.get(product.categoryId) : null,
      };
    }),
  );
  const source = {
    ...rawSource,
    items: await Promise.all(
      rawSource.items.map(async (item): Promise<ChangedItem> => {
        const saleUnit =
          item.configuration?.saleUnit ??
          products.find(({ product }) => product?._id === item.productId)
            ?.product?.saleUnit;
        // A rounded weight subtotal cannot reconstruct the price per kg.
        const weightedRow =
          saleUnit === "kg" &&
          !item.configuration &&
          order.kind === "presencial"
            ? await ctx.db.get(item.key as Id<"itensPedido">)
            : null;
        const unitCents =
          saleUnit === "kg"
            ? (item.configuration?.unitCents ??
              (weightedRow
                ? Math.round(weightedRow.precoProdutoSnapshot * 100)
                : item.unitCents))
            : item.unitCents;
        return { ...item, unitCents, ...(saleUnit ? { saleUnit } : {}) };
      }),
    ),
  };
  return {
    source,
    finance,
    dispatch,
    products,
    fingerprint: JSON.stringify({
      source: rawSource.fingerprint,
      finance,
      dispatch,
      products,
    }),
    before: JSON.stringify({
      source: JSON.parse(source.before),
      finance,
      dispatch,
    }),
  };
}
// DEC-343: direct saving is an existing manager authorization exercised before
// any product is complete. Later edits retain the request/decide protocol.
async function canSaveDirect(
  ctx: Ctx,
  args: Scope,
  order: BasketOrder,
  actor: Doc<"operators">,
  data: Awaited<ReturnType<typeof state>>,
  delegatedRemoval = false,
) {
  if (
    (await directServiceContext(ctx, args.unit, order, actor)) &&
    (!("officialPricing" in data) || data.officialPricing === true)
  )
    return true;
  if ("deliveryRevisionWindow" in data && data.deliveryRevisionWindow === "convenience")
    return isManagerRole(actor.role);
  if (
    (!isManagerRole(actor.role) && !delegatedRemoval) ||
    data.source.cancelled ||
    data.finance?.served ||
    data.finance?.finalized ||
    data.finance?.state === "finalized" ||
    data.dispatch?.departed ||
    data.dispatch?.delivered
  )
    return false;
  const conference = await conferenceForOrder(ctx, args.unit, order);
  if (
    conference?.released ||
    conference?.service ||
    (conference &&
      ["released", "served", "picked_up"].includes(conference.state))
  )
    return false;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId);
    if (!request || request.cancelled) return false;
    if (!request.acceptedOrderId) return request.attendanceState !== "aceito";
    const accepted = await ctx.db.get(request.acceptedOrderId);
    return Boolean(
      accepted &&
      !accepted.cancelled &&
      accepted.preparationReadyAt === undefined &&
      accepted.routes.length > 0 &&
      accepted.workItems?.length &&
      accepted.workItems.every(
        (item) => item.state !== "complete" && item.completedAt === undefined,
      ) &&
      accepted.routes.every((route) =>
        accepted.workItems?.some(
          (item) =>
            item.itemKey === route.itemKey &&
            item.state !== "complete" &&
            item.completedAt === undefined,
        ),
      ),
    );
  }
  const pedido = await ctx.db.get(order.pedidoId);
  if (
    !pedido ||
    !["aberto", "reaberto", "enviado_producao", "em_producao"].includes(
      pedido.status,
    )
  )
    return false;
  const items = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", pedido._id))
    .collect();
  const active = items.filter((item) => item.statusEntidade === "ativo");
  return (
    active.length > 0 &&
    active.every(
      (item) =>
        item.presencialCompletedAt === undefined &&
        ["aguardando", "em_producao"].includes(item.statusProducao),
    )
  );
}

async function deliveryRevisionWindow(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  current: Awaited<ReturnType<typeof state>>,
): Promise<"received" | "convenience" | null> {
  if (current.source.cancelled || current.dispatch?.departed || current.dispatch?.delivered ||
      current.finance?.served || current.finance?.finalized || current.finance?.state === "finalized")
    return null;
  const conference = await conferenceForOrder(ctx, unit, order);
  if (conference?.confirmation || conference?.released || conference?.service) return null;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId);
    if (!request || effectiveReceipt(request).delivery.fulfillment !== "delivery") return null;
    return request.acceptedOrderId ? "convenience" : "received";
  }
  const pedido = await ctx.db.get(order.pedidoId);
  if (pedido?.modalidadeAtendimento !== "delivery") return null;
  if (["aberto", "reaberto"].includes(pedido.status)) return "received";
  return ["enviado_producao", "em_producao", "pronto"].includes(pedido.status) ? "convenience" : null;
}

async function isConvenienceProduct(ctx: Ctx, productId: Id<"products">) {
  const product = await ctx.db.get(productId);
  const category = product ? await ctx.db.get(product.categoryId) : null;
  return Boolean(product?.active && category?.active &&
    (category.slug === "conveniencia" ||
      (category.slug === "bebidas" && product.origin === "revendido")) &&
    productionSectorFor(product, category) === "atendimento");
}
async function preview(
  ctx: Ctx,
  args: Scope,
  order: BasketOrder,
  input: Infer<typeof changeInput>,
  allowUnchanged = false,
) {
  const current = await state(ctx, args, order),
    source = current.source;
  if (
    source.cancelled ||
    input.lines.length !== source.items.length ||
    new Set(input.lines.map((i) => i.key)).size !== input.lines.length ||
    input.lines.some((i) => !source.items.some((s) => s.key === i.key)) ||
    input.lines.length + input.additions.length > 100
  )
    throw new ConvexError("change_invalid");
  if (
    order.kind === "presencial" &&
    !current.finance &&
    (await ctx.db
      .query("vendas")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
      .first())
  )
    throw new ConvexError("change_unavailable");
  if (input.refundCredit) {
    const credit = input.refundCredit,
      record = current.finance;
    if (
      !record?.receipt ||
      !record.adjustmentVersion ||
      record._id !== credit.recordId ||
      record.version !== credit.version ||
      netReceived(record) - source.totalCents !== credit.amountCents ||
      credit.amountCents <= 0 ||
      input.fulfillment ||
      !input.additions.length ||
      input.lines.some((line) => {
        const old = source.items.find((item) => item.key === line.key)!;
        return (
          line.quantity !== old.quantity ||
          line.unitCents !== old.unitCents ||
          line.note.trim() !== old.note ||
          Boolean(line.configurationInput)
        );
      })
    )
      throw new ConvexError("change_conflict");
  }
  const configurationInputs = input.lines
    .filter((line) => line.quantity > 0 && line.configurationInput)
    .map((line) => {
      const configuration = line.configurationInput!;
      const original = source.items.find((item) => item.key === line.key)!;
      if (
        !original.configuration ||
        configuration.itemKey !== line.key ||
        configuration.quantity !== line.quantity ||
        configuration.note.trim() !== line.note.trim()
      )
        throw new ConvexError("change_invalid");
      return configuration;
    });
  const configurations = configurationInputs.length
    ? await resolveConfiguredItems(ctx, configurationInputs, args.unit)
    : [];
  const items = source.items.map((item): ChangedItem => {
    const line = input.lines.find((i) => i.key === item.key)!;
    const configuration =
      configurations.find((resolved) => resolved.itemKey === item.key) ??
      item.configuration;
    const saleUnit =
      configuration?.saleUnit ??
      current.products.find(({ product }) => product?._id === item.productId)
        ?.product?.saleUnit;
    validChangeQuantity(line.quantity, saleUnit);
    safe(line.unitCents);
    if (line.note.length > 500) throw new ConvexError("change_invalid");
    return {
      ...item,
      ...(configuration
        ? { productId: configuration.productId, name: configuration.name }
        : {}),
      quantity: line.quantity,
      unitCents: line.unitCents,
      note: line.note.trim(),
      ...(saleUnit ? { saleUnit } : {}),
      ...(configuration
        ? {
            configuration: {
              ...configuration,
              quantity: line.quantity,
              unitCents: line.unitCents,
              totalCents: changedTotal(line.unitCents, line.quantity, saleUnit),
              note: line.note.trim(),
            },
          }
        : {}),
    };
  });
  const resolved = input.additions.length
    ? await resolveConfiguredItems(ctx, input.additions, args.unit)
    : [];
  const officialPricing =
    input.lines.every((line) => {
      const original = source.items.find((item) => item.key === line.key)!;
      const configuration = configurations.find(
        (item) => item.itemKey === line.key,
      );
      return (
        line.unitCents === (configuration?.unitCents ?? original.unitCents)
      );
    }) &&
    resolved.every(
      (item) =>
        input.additionPrices.find((price) => price.key === item.itemKey)
          ?.unitCents === item.unitCents,
    );
  const revisionWindow = input.deliveryRevision
    ? await deliveryRevisionWindow(ctx, args.unit, order, current) : null;
  if (input.deliveryRevision && (!revisionWindow || args.mode !== "atendimento" ||
      input.fulfillment || input.refundCredit)) throw new ConvexError("change_delivery_revision_closed");
  if (revisionWindow === "convenience" && (
      !officialPricing || !resolved.length ||
      input.lines.some((line) => {
        const previous = source.items.find((item) => item.key === line.key)!;
        return Boolean(line.configurationInput) || line.quantity !== previous.quantity ||
          line.note.trim() !== previous.note || line.unitCents !== previous.unitCents;
      }) ||
      !(await Promise.all(resolved.map((item) => isConvenienceProduct(ctx, item.productId)))).every(Boolean)
    )) throw new ConvexError("change_delivery_convenience_only");
  if (input.refundCredit && !officialPricing)
    throw new ConvexError("change_invalid");
  if (
    input.additionPrices.length !== resolved.length ||
    new Set(input.additionPrices.map((i) => i.key)).size !== resolved.length
  )
    throw new ConvexError("change_invalid");
  for (const item of resolved) {
    const price = input.additionPrices.find((p) => p.key === item.itemKey);
    if (!price || items.some((i) => i.key === item.itemKey))
      throw new ConvexError("change_invalid");
    const unitCents = safe(price.unitCents);
    items.push({
      key: item.itemKey,
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitCents,
      note: item.note,
      configuration: {
        ...item,
        unitCents,
        totalCents: changedTotal(unitCents, item.quantity, item.saleUnit),
      },
    });
  }
  const active = items.filter((i) => i.quantity > 0),
    cancelAll = active.length === 0;
  const subtotalCents = safe(
      active.reduce(
        (sum, i) =>
          sum +
          changedTotal(
            i.unitCents,
            i.quantity,
            i.configuration?.saleUnit ??
              current.products.find(
                ({ product }) => product?._id === i.productId,
              )?.product?.saleUnit,
          ),
        0,
      ),
    ),
    deliveryCents = cancelAll ? 0 : source.deliveryCents;
  const deliveryOptions = input.fulfillment
    ? await fulfillmentOptions(ctx, args.unit, order)
    : undefined;
  const fulfillment = input.fulfillment
    ? projectFulfillment(deliveryOptions!, input.fulfillment)
    : undefined;
  const fulfillmentOnly = Boolean(
    fulfillment &&
    comparableDraftItems(items) === comparableDraftItems(source.items),
  );
  if (fulfillment && !fulfillmentOnly) throw new ConvexError("change_invalid");
  if (fulfillment && current.finance && settlementRequired(current.finance))
    throw new ConvexError("change_courier_settlement_required");
  if (
    fulfillment &&
    !deliveryOptions!.pickupTransfer &&
    fulfillment.fulfillment === deliveryOptions!.current &&
    (fulfillment.fulfillment === "pickup" ||
      fulfillment.destination?.id === deliveryOptions!.addressId)
  )
    throw new ConvexError("change_invalid");
  const nextDeliveryCents = fulfillment?.amountCents ?? deliveryCents;
  const totalCents = safe(
    Math.max(0, subtotalCents - source.discountCents) + nextDeliveryCents,
  );
  if (
    !allowUnchanged &&
    !fulfillment &&
    comparableDraftItems(items) === comparableDraftItems(source.items)
  )
    throw new ConvexError("change_invalid");
  return {
    ...current,
    deliveryRevisionWindow: revisionWindow,
    officialPricing,
    items,
    subtotalCents,
    deliveryCents: nextDeliveryCents,
    totalCents,
    cancelAll,
    fulfillment,
    fulfillmentOnly,
    fingerprint: fulfillment
      ? JSON.stringify([current.fingerprint, fulfillment])
      : current.fingerprint,
  };
}
async function canSaveFulfillment(
  ctx: Ctx,
  args: Scope,
  order: BasketOrder,
  actor: Doc<"operators">,
  data: Awaited<ReturnType<typeof preview>>,
) {
  if (!data.fulfillmentOnly || actor.role === "delivery") return false;
  if (isManagerRole(actor.role)) return true;
  if (
    data.dispatch?.departed ||
    data.dispatch?.delivered ||
    data.finance?.served ||
    data.finance?.finalized ||
    data.finance?.state === "finalized"
  )
    return false;
  const conference = await conferenceForOrder(ctx, args.unit, order);
  return (
    !conference?.service &&
    !["served", "picked_up"].includes(conference?.state ?? "")
  );
}
export const fulfillmentPreview = query({
  args: { ...scope, order: basketOrder, fulfillment: fulfillmentChange },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (actor.role === "delivery") throw new ConvexError("client_forbidden");
    const source = (await state(ctx, args, args.order)).source;
    const input = {
      lines: source.items.map((i) => ({
        key: i.key,
        quantity: i.quantity,
        unitCents: i.unitCents,
        note: i.note,
      })),
      additions: [],
      additionPrices: [],
      fulfillment: args.fulfillment,
    };
    try {
      const data = await preview(ctx, args, args.order, input);
      return {
        available: true as const,
        input,
        fingerprint: data.fingerprint,
        totalCents: data.totalCents,
        deliveryCents: data.deliveryCents,
        fulfillment: data.fulfillment!,
        canSaveDirect: await canSaveFulfillment(
          ctx,
          args,
          args.order,
          actor,
          data,
        ),
      };
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      if (
        [
          "change_address_required",
          "change_fulfillment_unavailable",
          "change_courier_settlement_required",
          "change_invalid",
        ].includes(code)
      )
        return { available: false as const, error: code };
      throw error;
    }
  },
});

export const saveAddress = mutation({
  args: {
    ...scope,
    order: basketOrder,
    address: clientAddressValidator,
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (actor.role === "delivery") throw new ConvexError("client_forbidden");
    return registerOrderAddress(
      ctx,
      args.unit,
      args.order,
      actor,
      args.address,
      args.expectedVersion,
    );
  },
});

function validChangeQuantity(quantity: number, saleUnit?: SaleUnit) {
  if (quantity === 0) return;
  if (quantity > 999 || !isValidSaleQuantity(quantity, saleUnit))
    throw new ConvexError("change_invalid");
}
function changedTotal(
  unitCents: number,
  quantity: number,
  saleUnit?: SaleUnit,
) {
  if (quantity === 0) return 0;
  try {
    return safe(saleTotalCents(unitCents, quantity, saleUnit));
  } catch {
    throw new ConvexError("change_invalid");
  }
}
function configurationRecipe(configuration: BagResolvedItem) {
  // Manual quantity/unit-price adjustments do not themselves change a recipe.
  const { itemKey, quantity, unitCents, totalCents, ...recipe } = configuration;
  void itemKey;
  void quantity;
  void unitCents;
  void totalCents;
  return comparable(recipe);
}
function changedRecipe(
  before: Pick<ChangedItem, "productId" | "note" | "configuration">,
  after: ChangedItem,
) {
  return (
    before.note !== after.note ||
    before.productId !== after.productId ||
    (before.configuration && after.configuration
      ? configurationRecipe(before.configuration) !==
        configurationRecipe(after.configuration)
      : Boolean(before.configuration) !== Boolean(after.configuration))
  );
}
/** Read-only commercial review. Persistence still goes through save and its policy. */
export const reviewPreview = query({
  args: {
    ...scope,
    order: basketOrder,
    input: changeInput,
    expectedFingerprint: v.string(),
  },
  returns: v.object({
    items: v.array(changedItem),
    fingerprint: v.string(),
    totalCents: v.number(),
    subtotalCents: v.number(),
    deliveryCents: v.number(),
    discountCents: v.number(),
  }),
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    if (args.input.fulfillment) throw new ConvexError("change_invalid");
    const data = await preview(ctx, args, args.order, args.input, true);
    if (data.fingerprint !== args.expectedFingerprint)
      throw new ConvexError("change_conflict");
    return {
      items: data.items,
      fingerprint: data.fingerprint,
      totalCents: data.totalCents,
      subtotalCents: data.subtotalCents,
      deliveryCents: data.deliveryCents,
      discountCents: data.source.discountCents,
    };
  },
});
export const configurationDraft = query({
  args: {
    ...scope,
    order: basketOrder,
    itemKey: v.string(),
    expectedFingerprint: v.string(),
  },
  returns: v.union(
    v.object({
      input: bagInputValidator,
      productId: v.id("products"),
      pizzaKind: v.union(v.literal("salgada"), v.literal("doce"), v.null()),
      fingerprint: v.string(),
      canSaveDirect: v.boolean(),
      unitCents: v.number(),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    const data = await state(ctx, args, args.order);
    const item = data.source.items.find((row) => row.key === args.itemKey);
    if (
      data.source.cancelled ||
      data.fingerprint !== args.expectedFingerprint ||
      !item?.configuration
    )
      return null;
    const input = await inputForItem(ctx, {
      configurationSnapshot: item.configuration,
      quantidade: item.quantity,
    });
    return {
      input: { ...input, itemKey: item.key },
      productId: item.productId,
      pizzaKind: item.configuration.pizza?.kind ?? null,
      fingerprint: data.fingerprint,
      canSaveDirect: await canSaveDirect(ctx, args, args.order, actor, data),
      unitCents: item.unitCents,
    };
  },
});
export const detail = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order),
      data = await state(ctx, args, args.order);
    const changes = await ctx.db
      .query("orderChanges")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)),
      )
      .order("desc")
      .take(100);
    const history = await Promise.all(
      changes.map((change) => refundHistoryChange(ctx, change)),
    );
    const completedEvents = new Set<string>();
    const projectedHistory = history.map((change) => {
      if (!change.refundResult) return change;
      if (completedEvents.has(change.refundResult.eventId))
        return { ...change, refundResult: undefined };
      completedEvents.add(change.refundResult.eventId);
      return change;
    });
    const operationalDirect = await directServiceContext(
      ctx,
      args.unit,
      args.order,
      actor,
    );
    const canRemoveItems =
      operationalDirect || (await mayRemoveOrderItems(ctx, args.unit, actor));
    const revisionWindow = args.mode === "atendimento" && actor.role !== "delivery"
      ? await deliveryRevisionWindow(ctx, args.unit, args.order, data) : null;
    const draftOrder =
      args.order.kind === "presencial"
        ? await ctx.db.get(args.order.pedidoId)
        : null;
    return {
      ...data.source,
      fingerprint: data.fingerprint,
      canAuthorize: isManagerRole(actor.role),
      automaticPrices: operationalDirect,
      canCancelDirect: operationalDirect,
      canRemoveItems,
      deliveryRevisionWindow: revisionWindow,
      canSaveConvenience: revisionWindow === "convenience" && isManagerRole(actor.role),
      fulfillmentOptions:
        actor.role === "delivery"
          ? null
          : await fulfillmentOptions(ctx, args.unit, args.order),
      canChangeFulfillment: actor.role !== "delivery" && !data.source.cancelled,
      canRemoveDirect:
        canRemoveItems &&
        (await canSaveDirect(ctx, args, args.order, actor, data, true)),
      canSaveDirect: await canSaveDirect(ctx, args, args.order, actor, data),
      canResumeDraft: Boolean(
        draftOrder &&
        !draftOrder.presencialComandaId &&
        (await isOpenOrderDraft(ctx, draftOrder)),
      ),
      changes: await Promise.all(projectedHistory.map(async (change) => ({
        ...change,
        ...(change.requested.actor.operatorId === actor._id ? { canUseExecutionGrant: true as const } : {}),
        ...(change.requiresExecutionGrant ? {
          executionHistory: (await ctx.db.query("orderChangeEvents")
            .withIndex("by_change", (q) => q.eq("changeId", change._id)).order("desc").take(30))
            .filter((event) => event.action === "execution_granted" || event.action === "execution_revoked")
            .map(({ actor, action, at, note }) => ({ actor: actor.name, action, at, note })),
        } : {}),
      }))),
    };
  },
});
export const list = query({
  args: {
    ...scope,
    state: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    if (args.paginationOpts.numItems < 1 || args.paginationOpts.numItems > 100)
      throw new ConvexError("change_invalid");
    const result = await ctx.db
      .query("orderChanges")
      .withIndex("by_state", (q) =>
        q.eq("unit", args.unit).eq("state", args.state),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    const page = [];
    for (const row of result.page)
      page.push({
        ...row,
        number: (await changeSource(ctx, args.unit, row.order)).number,
        customer: (await changeSource(ctx, args.unit, row.order)).customer,
      });
    return { ...result, page };
  },
});
const submissionArgs = {
  ...scope,
  order: basketOrder,
  input: changeInput,
  expectedFingerprint: v.string(),
  reason: v.string(),
  operationId: v.string(),
  responsibleId: v.optional(v.id("operators")),
};

async function isPreparationConfigurationChange(
  ctx: Ctx,
  order: BasketOrder,
  input: Infer<typeof changeInput>,
  data: Awaited<ReturnType<typeof preview>>,
) {
  if (data.cancelAll || data.source.cancelled || data.fulfillment || input.refundCredit || input.additions.length ||
      input.lines.filter((line) => line.configurationInput).length !== 1 ||
      data.totalCents !== data.source.totalCents || data.dispatch?.departed ||
      data.finance?.served || data.finance?.finalized || data.finance?.state === "finalized" ||
      input.lines.some((line) => {
        const original = data.source.items.find((item) => item.key === line.key);
        return !original || line.quantity !== original.quantity || line.unitCents !== original.unitCents ||
          (!line.configurationInput && line.note.trim() !== original.note);
      })) return false;
  if (order.kind === "presencial") {
    const pedido = await ctx.db.get(order.pedidoId);
    return pedido?.status === "em_producao" || pedido?.status === "enviado_producao";
  }
  const request = await ctx.db.get(order.requestId);
  const accepted = request?.acceptedOrderId ? await ctx.db.get(request.acceptedOrderId) : null;
  return Boolean(accepted && !accepted.cancelled && accepted.preparationStartedAt !== undefined &&
    accepted.preparationReadyAt === undefined);
}

async function submitChange(
  ctx: MutationCtx,
  args: Scope & {
    order: BasketOrder;
    input: Infer<typeof changeInput>;
    expectedFingerprint: string;
    reason: string;
    operationId: string;
    responsibleId?: Id<"operators">;
  },
  direct: boolean,
) {
  const actor = await authorize(ctx, args, args.order);
  const revision = args.input.deliveryRevision;
  if (revision && !hasOperationalRole(actor, ["gerente", "atendente"], args.unit))
    throw new ConvexError("client_forbidden");
  const note = reason(revision
    ? `Solicitado por: ${revision.requestedBy === "customer" ? "Cliente" : "Estabelecimento"}. Cliente confirmou os itens e o total.${args.reason.trim() ? " " + args.reason.trim() : ""}`
    : args.reason, false);
  if (!/^[a-f0-9]{64}$/.test(args.operationId))
    throw new ConvexError("change_invalid");
  const fingerprint = JSON.stringify({
    order: args.order,
    input: args.input,
    expected: args.expectedFingerprint,
    note,
    ...(direct ? { operation: "save" } : {}),
    ...(args.responsibleId ? { responsibleId: args.responsibleId } : {}),
  });
  const previous = await ctx.db
    .query("orderChangeOperations")
    .withIndex("by_operation", (q) =>
      q
        .eq("unit", args.unit)
        .eq("actorId", actor._id)
        .eq("operationId", args.operationId),
    )
    .unique();
  if (previous) {
    if (previous.fingerprint !== fingerprint)
      throw new ConvexError("change_conflict");
    const saved = await ctx.db.get(previous.changeId);
    if (!saved || saved.unit !== args.unit)
      throw new ConvexError("change_conflict");
    return {
      id: previous.changeId,
      version: direct ? saved.version : previous.version,
      state: saved.state,
    };
  }
  const data = await preview(ctx, args, args.order, args.input);
  const requiresExecutionGrant = args.mode === "atendimento" &&
    !isManagerRole(actor.role) && hasOperationalRole(actor, ["atendente"], args.unit) &&
    await isPreparationConfigurationChange(ctx, args.order, args.input, data);
  const operationalDirect =
    data.officialPricing &&
    (await directServiceContext(ctx, args.unit, args.order, actor));
  if (data.fulfillment && actor.role === "delivery")
    throw new ConvexError("client_forbidden");
  const delegatedRemoval =
    !data.cancelAll &&
    !args.input.fulfillment &&
    args.input.additions.length === 0 &&
    args.input.lines.some((line) => line.quantity === 0) &&
    args.input.lines.every((line) => {
      const original = data.source.items.find((item) => item.key === line.key);
      return (
        original &&
        !line.configurationInput &&
        (line.quantity === original.quantity || line.quantity === 0) &&
        line.unitCents === original.unitCents &&
        line.note.trim() === original.note
      );
    }) &&
    (await mayRemoveOrderItems(ctx, args.unit, actor));
  // Only the authoritative resolved items determine a total cancellation.
  if (data.cancelAll) reason(args.reason);
  if (data.fingerprint !== args.expectedFingerprint)
    throw new ConvexError("change_conflict");
  if (operationalDirect) {
    const changedKeys = data.source.items
      .filter((old) => {
        const next = data.items.find((item) => item.key === old.key);
        return (
          !next || comparableDraftItems([old]) !== comparableDraftItems([next])
        );
      })
      .map((item) => item.key);
    const tasks = await ctx.db
      .query("orderCorrectionTasks")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order)),
      )
      .collect();
    const conference = await conferenceForOrder(ctx, args.unit, args.order);
    if (
      tasks.some(
        (task) =>
          !correctionTaskClosed(task) &&
          changedKeys.includes(task.replacementItemKey ?? task.itemKey),
      ) ||
      (conference &&
        activeCorrections(conference).some((issue) =>
          changedKeys.includes(issue.itemKey),
        ))
    )
      throw new ConvexError("change_correction_pending");
  }
  const routing =
    data.cancelAll && !operationalDirect
      ? await cancellationRoute(ctx, args.unit, args.responsibleId)
      : undefined;
  const confirmOwnCancellation =
    direct &&
    Boolean(args.responsibleId) &&
    data.cancelAll &&
    isManagerRole(actor.role) &&
    routing?.responsible.operatorId === actor._id;
  const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    },
    orderKey = dispatchKey(args.order);
  const id = await ctx.db.insert("orderChanges", {
    unit: args.unit,
    order: args.order,
    orderKey,
    version: 1,
    state: "pending",
    ...(requiresExecutionGrant ? { requiresExecutionGrant: true } : {}),
    reason: note,
    requested: fact,
    sourceFingerprint: data.fingerprint,
    before: data.before,
    input: args.input,
    items: data.items,
    previousItems: data.source.items,
    previousDeliveryCents: data.source.deliveryCents,
    previousTotalCents: data.source.totalCents,
    totalCents: data.totalCents,
    deliveryCents: data.deliveryCents,
    cancelAll: data.cancelAll,
    ...(routing ? { cancellationRouting: routing } : {}),
  });
  await ctx.db.insert("orderChangeEvents", {
    unit: args.unit,
    changeId: id,
    orderKey,
    actor: fact.actor,
    at: fact.at,
    action: "requested",
    version: 1,
    before: data.before,
    after: JSON.stringify(await ctx.db.get(id)),
    note,
  });
  let version = 1;
  let resultState: Doc<"orderChanges">["state"] = "pending";
  if (
    !requiresExecutionGrant && (operationalDirect ||
    (direct &&
      (confirmOwnCancellation ||
        (await canSaveFulfillment(ctx, args, args.order, actor, data)) ||
        (!data.cancelAll &&
          !data.fulfillmentOnly &&
          (await canSaveDirect(
            ctx,
            args,
            args.order,
            actor,
            data,
            delegatedRemoval,
          ))))))
  ) {
    const change = (await ctx.db.get(id))!;
    await apply(
      ctx,
      args,
      change,
      actor,
      data,
      fact,
      undefined,
      operationalDirect,
    );
    const patch = {
      state: "approved" as const,
      appliedItems: (await changeSource(ctx, args.unit, args.order)).items,
      version: 2,
      decided: fact,
      decisionNote: confirmOwnCancellation ? note : "",
    };
    await ctx.db.patch(id, patch);
    await ctx.db.insert("orderChangeEvents", {
      unit: args.unit,
      changeId: id,
      orderKey,
      actor: fact.actor,
      at: fact.at,
      action: patch.state,
      version: patch.version,
      before: JSON.stringify(change),
      after: JSON.stringify({ ...change, ...patch }),
      note: patch.decisionNote,
    });
    version = patch.version;
    resultState = patch.state;
  }
  await ctx.db.insert("orderChangeOperations", {
    unit: args.unit,
    actorId: actor._id,
    operationId: args.operationId,
    fingerprint,
    changeId: id,
    version,
  });
  return { id, version, state: resultState };
}
export const request = mutation({
  args: submissionArgs,
  handler: async (ctx, args) => {
    const { id, version } = await submitChange(ctx, args, false);
    return { id, version };
  },
});
export const save = mutation({
  args: submissionArgs,
  returns: v.object({
    id: v.id("orderChanges"),
    version: v.number(),
    state: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
  }),
  handler: (ctx, args) => submitChange(ctx, args, true),
});

async function apply(
  ctx: MutationCtx,
  args: Scope,
  change: Doc<"orderChanges">,
  actor: Doc<"operators">,
  data: Awaited<ReturnType<typeof preview>>,
  fact: NonNullable<Doc<"orderChanges">["decided"]>,
  tableExchange?: { itemKey: string; additionKey: string },
  operationalDirect = false,
) {
  let exchangeItemKey: string | undefined;
  const previousNative =
    change.order.kind === "presencial"
      ? await ctx.db.get(change.order.pedidoId)
      : null;
  const transferTarget =
    data.fulfillment?.fulfillment === "delivery" ? "delivery" : "retirada";
  const modalityTransfer =
    previousNative &&
    data.fulfillment &&
    previousNative.modalidadeAtendimento !== transferTarget
      ? { from: previousNative.modalidadeAtendimento, to: transferTarget }
      : null;
  const previousConference = await conferenceForOrder(
    ctx,
    args.unit,
    change.order,
  );
  let newWork = false;
  if (data.fulfillment) {
    if (actor.role === "delivery") throw new ConvexError("client_forbidden");
    if (
      !isManagerRole(actor.role) &&
      (data.dispatch?.departed ||
        data.dispatch?.delivered ||
        data.finance?.served ||
        data.finance?.finalized ||
        data.finance?.state === "finalized")
    )
      throw new ConvexError("client_forbidden");
    if (change.order.kind === "catalog") {
      const row = (await ctx.db.get(change.order.requestId))!;
      const quoteId = await ctx.db.insert("catalogDeliveryQuotes", {
        ...data.fulfillment,
        contextId: row.contextId,
        requestId: `operational:${change._id}`,
        fingerprint: JSON.stringify(data.fulfillment),
        issuedAt: fact.at,
        confirmedAt: fact.at,
      });
      await ctx.db.patch(row._id, {
        fulfillmentAdjustment: {
          ...data.fulfillment,
          quoteId,
          issuedAt: fact.at,
          confirmedAt: fact.at,
        },
      });
    } else {
      const row = (await ctx.db.get(change.order.pedidoId))!;
      const address = data.fulfillment.destination;
      const profile = row.clientRegistrationId
        ? await ctx.db.get(row.clientRegistrationId)
        : null;
      const registered = profile?.addresses.find((a) => a.id === address?.id);
      await ctx.db.patch(row._id, {
        fulfillmentAdjustment: data.fulfillment,
        modalidadeAtendimento:
          data.fulfillment.fulfillment === "delivery" ? "delivery" : "retirada",
        ...(address
          ? {
              enderecoEntrega: {
                ...(registered
                  ? {
                      cep: registered.cep,
                      cidade: registered.cidade,
                      uf: registered.uf,
                    }
                  : (row.enderecoEntrega ?? {
                      cep: "",
                      cidade: "",
                      uf: "",
                    })),
                logradouro: address.logradouro,
                numero: address.numero,
                bairro: address.bairro,
                complemento: address.complemento,
                referencia: address.referencia,
              },
            }
          : {}),
      });
    }
  }
  if (change.order.kind === "catalog") {
    const row = (await ctx.db.get(change.order.requestId))!,
      accepted = row.acceptedOrderId
        ? await ctx.db.get(row.acceptedOrderId)
        : null;
    const previous = effectiveReceipt(row),
      adjustedItems = [];
    for (const item of data.items.filter((i) => i.quantity > 0)) {
      if (!item.configuration) throw new ConvexError("change_invalid");
      const old = previous.bag.items.find((i) => i.itemKey === item.key);
      const recipeChanged =
        old &&
        (changedRecipe(
          { productId: old.productId, note: old.note, configuration: old },
          item,
        ) ||
          (item.configuration.saleUnit === "kg" &&
            item.quantity > old.quantity));
      if (old && !recipeChanged && item.quantity > old.quantity) {
        adjustedItems.push({
          ...item.configuration,
          quantity: old.quantity,
          totalCents: changedTotal(
            item.unitCents,
            old.quantity,
            item.configuration.saleUnit,
          ),
        });
        adjustedItems.push({
          ...item.configuration,
          itemKey: `${change._id}:${item.key}`,
          quantity: item.quantity - old.quantity,
          totalCents: changedTotal(
            item.unitCents,
            item.quantity - old.quantity,
            item.configuration.saleUnit,
          ),
        });
      } else
        adjustedItems.push({
          ...item.configuration,
          itemKey: recipeChanged ? `${change._id}:${item.key}` : item.key,
        });
    }
    await ctx.db.patch(row._id, {
      attendanceVersion: (row.attendanceVersion ?? 1) + 1,
      adjusted: {
        items: adjustedItems,
        subtotalCents: data.subtotalCents,
        deliveryCents: data.deliveryCents,
        totalCents: data.totalCents,
      },
      ...(data.cancelAll ? { cancelled: fact } : {}),
    });
    if (accepted) {
      const routes: Doc<"catalogOperationalOrders">["routes"] = [],
        workItems: NonNullable<Doc<"catalogOperationalOrders">["workItems"]> =
          [];
      for (const item of adjustedItems) {
        const existing = accepted.routes.find(
            (r) => r.itemKey === item.itemKey,
          ),
          work = accepted.workItems?.find((w) => w.itemKey === item.itemKey);
        const product = await ctx.db.get(item.productId),
          category = await ctx.db.get(item.categoryId);
        const sector =
          existing?.sector ??
          (product && category ? productionSectorFor(product, category) : null);
        if (!sector) throw new ConvexError("mesas_route");
        routes.push({
          itemKey: item.itemKey,
          name: item.name,
          quantity: item.quantity,
          sector,
          ...(existing?.station
            ? { station: existing.station }
            : product && category && productionStationFor(product, category)
              ? { station: productionStationFor(product, category)! }
              : {}),
        });
        if (work) workItems.push(data.deliveryRevisionWindow === "convenience"
          ? work : { ...work, version: work.version + 1 });
        else {
          newWork = true;
          workItems.push({
            itemKey: item.itemKey,
            state: "pending" as const,
            version: 0,
          });
        }
      }
      const updated = (await ctx.db.get(row._id))!;
      await ctx.db.patch(accepted._id, {
        originalReceipt: accepted.originalReceipt ?? accepted.receipt,
        originalRoutes: [
          ...new Map(
            [...(accepted.originalRoutes ?? []), ...accepted.routes].map(
              (r) => [r.itemKey, r],
            ),
          ).values(),
        ],
        receipt: effectiveReceipt(updated),
        routes,
        workItems,
        workVersion: (accepted.workVersion ?? 0) + 1,
        version: accepted.version + 1,
        kitchenActive: routes.some(
          (r) =>
            r.sector === "cozinha" &&
            workItems.find((w) => w.itemKey === r.itemKey)?.state !==
              "complete",
        ),
        separationActive: routes.some(
          (r) =>
            r.sector === "atendimento" &&
            workItems.find((w) => w.itemKey === r.itemKey)?.state !==
              "complete",
        ),
        preparationReadyAt:
          data.cancelAll || workItems.some((w) => w.state !== "complete")
            ? undefined
            : (accepted.preparationReadyAt ?? fact.at),
        ...(data.cancelAll ? { cancelled: fact } : {}),
      });
      if (newWork && data.deliveryRevisionWindow === "convenience") {
        const currentOrder = (await ctx.db.get(accepted._id))!;
        const existingKeys = new Set(accepted.routes.map((route) => route.itemKey));
        await startPaperCatalogWork(ctx, {
          ...currentOrder, routes: currentOrder.routes.filter((route) => !existingKeys.has(route.itemKey)),
        }, actor);
      } else if (!data.cancelAll)
        await startPaperCatalogWork(
          ctx,
          (await ctx.db.get(accepted._id))!,
          actor,
        );
    }
  } else {
    const order = (await ctx.db.get(change.order.pedidoId))!,
      inserted: Id<"itensPedido">[] = [];
    const originalItems = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    // DEC483: editing an unconfirmed order is not its physical submission.
    // Initial comanda additions remain in their draft until registerRound.
    const enqueueAdditions =
      !["aberto", "reaberto"].includes(order.status) ||
      order.encomenda?.startedAt !== undefined ||
      originalItems.some(
        (item) =>
          item.statusEntidade === "ativo" &&
          item.presencialSentAt !== undefined,
      );
    let roundId: Id<"presencialRounds"> | undefined;
    const newRound = async () => {
      if (!order.presencialComandaId || roundId) return;
      const comanda = (await ctx.db.get(order.presencialComandaId))!;
      const current = await ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) =>
          q.eq("comandaId", comanda._id).eq("number", comanda.currentRound),
        )
        .unique();
      const number =
        enqueueAdditions || current?.registeredAt !== undefined
          ? comanda.currentRound + 1
          : comanda.currentRound;
      roundId =
        !enqueueAdditions && current && current.registeredAt === undefined
          ? current._id
          : await ctx.db.insert("presencialRounds", {
              unit: args.unit,
              comandaId: comanda._id,
              number,
              ...(enqueueAdditions
                ? { registeredAt: fact.at, registeredBy: actor._id }
                : {}),
            });
      await ctx.db.patch(comanda._id, {
        currentRound: number,
        version: comanda.version + 1,
      });
    };
    for (const item of data.items) {
      const old = data.source.items.find((i) => i.key === item.key);
      if (
        operationalDirect &&
        old &&
        comparableDraftItems([old]) === comparableDraftItems([item])
      )
        continue;
      // DEC436: the limited one-for-one exchange never rewrites other work.
      if (tableExchange && old && old.key !== tableExchange.itemKey) continue;
      const saleUnit =
        item.configuration?.saleUnit ??
        data.products.find(({ product }) => product?._id === item.productId)
          ?.product?.saleUnit;
      const recipeChanged = Boolean(
        old &&
        (changedRecipe(old, item) ||
          (saleUnit === "kg" && item.quantity > old.quantity)),
      );
      if (old) {
        const id = old.key as Id<"itensPedido">,
          row = (await ctx.db.get(id))!;
        // A recipe adjustment in progress stays at its actual work position.
        // Already prepared items retain the existing rework/revision path.
        if (
          operationalDirect &&
          recipeChanged &&
          item.productId === old.productId &&
          item.quantity === old.quantity &&
          row.presencialSentAt !== undefined &&
          ["em_producao", "aguardando"].includes(row.statusProducao)
        ) {
          await ctx.db.patch(id, {
            observacaoItem: item.note || undefined,
            precoProdutoSnapshot: item.unitCents / 100,
            subtotal:
              changedTotal(item.unitCents, item.quantity, saleUnit) / 100,
            presencialWorkVersion: (row.presencialWorkVersion ?? 0) + 1,
            ...(item.configuration
              ? { configurationSnapshot: item.configuration }
              : {}),
          });
          continue;
        }
        if (!item.quantity || recipeChanged)
          await ctx.db.patch(id, {
            statusEntidade: "cancelado",
            statusProducao: "cancelado",
            presencialWorkVersion: (row.presencialWorkVersion ?? 0) + 1,
          });
        else
          await ctx.db.patch(id, {
            quantidade: Math.min(item.quantity, old.quantity),
            precoProdutoSnapshot: item.unitCents / 100,
            subtotal:
              changedTotal(
                item.unitCents,
                Math.min(item.quantity, old.quantity),
                saleUnit,
              ) / 100,
            presencialWorkVersion: (row.presencialWorkVersion ?? 0) + 1,
            ...(item.configuration
              ? {
                  configurationSnapshot: {
                    ...item.configuration,
                    quantity: Math.min(item.quantity, old.quantity),
                    totalCents: changedTotal(
                      item.unitCents,
                      Math.min(item.quantity, old.quantity),
                      saleUnit,
                    ),
                  },
                }
              : {}),
          });
        if ((item.quantity <= old.quantity && !recipeChanged) || !item.quantity)
          continue;
      }
      if (!item.quantity) continue;
      if (!tableExchange) await newRound();
      const quantity =
        old && !recipeChanged ? item.quantity - old.quantity : item.quantity;
      const configuration = item.configuration
        ? {
            ...item.configuration,
            itemKey: `${change._id}:${item.key}`,
            quantity,
            totalCents: changedTotal(item.unitCents, quantity, saleUnit),
          }
        : undefined;
      if (
        configuration &&
        tableExchange &&
        item.key === tableExchange.additionKey
      ) {
        const original = await ctx.db.get(
          tableExchange.itemKey as Id<"itensPedido">,
        );
        const id = await ctx.db.insert("itensPedido", {
          ...configuredItemFields(order, configuration),
          presencialRoundId: original?.presencialRoundId,
          statusProducao: "pronto",
          presencialWorkSector: "atendimento",
          presencialWorkStation: "separacao",
          presencialWorkVersion: 1,
          presencialSentAt: fact.at,
          presencialSentBy: actor._id,
          presencialCompletedAt: fact.at,
          presencialCompletedBy: actor._id,
        });
        inserted.push(id);
        exchangeItemKey = id;
      } else if (configuration)
        inserted.push(
          await ctx.db.insert("itensPedido", {
            ...configuredItemFields(order, configuration),
            presencialRoundId: roundId,
          }),
        );
      else if (old) {
        const original = (await ctx.db.get(old.key as Id<"itensPedido">))!;
        const { _id, _creationTime, ...fields } = original;
        void _id;
        void _creationTime;
        inserted.push(
          await ctx.db.insert("itensPedido", {
            ...fields,
            quantidade: quantity,
            precoProdutoSnapshot: item.unitCents / 100,
            subtotal: changedTotal(item.unitCents, quantity, saleUnit) / 100,
            observacaoItem: item.note || undefined,
            statusEntidade: "ativo",
            statusProducao: "aguardando",
            presencialSentAt: undefined,
            presencialCompletedAt: undefined,
            presencialRoundId: roundId,
            dataAdicionado: new Date(fact.at).toISOString(),
          }),
        );
      }
    }
    newWork = inserted.length > 0 && !tableExchange && enqueueAdditions;
    const remaining = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    const ready =
      remaining.some((i) => i.statusEntidade === "ativo") &&
      remaining
        .filter((i) => i.statusEntidade === "ativo")
        .every((i) => i.statusProducao === "pronto");
    if (data.cancelAll && order.presencialComandaId) {
      const comanda = (await ctx.db.get(order.presencialComandaId))!;
      if (comanda.state === "aberta")
        await ctx.db.patch(comanda._id, {
          state: "fechamento",
          version: comanda.version + 1,
        });
    }
    await ctx.db.patch(order._id, {
      totalBruto: (data.subtotalCents + data.deliveryCents) / 100,
      totalLiquido: data.totalCents / 100,
      ...(data.cancelAll ? { adjustmentCancelled: fact } : {}),
      ...(newWork ? { status: "em_producao" } : {}),
      ...(!data.cancelAll &&
      !newWork &&
      ready &&
      ["em_producao", "enviado_producao"].includes(order.status)
        ? { status: "pronto" }
        : {}),
    });
    if (newWork)
      await enqueuePresencialItems(
        ctx,
        (await ctx.db.get(order._id))!,
        actor,
        inserted,
      );
    await ctx.db.insert("eventosPedido", {
      unit: args.unit,
      pedidoId: order._id,
      tipo: modalityTransfer
        ? "pedido_transferido"
        : data.cancelAll
          ? operationalDirect
            ? "pedido_cancelado"
            : "pedido_cancelamento_autorizado"
          : operationalDirect
            ? "pedido_alterado"
            : "pedido_alteracao_autorizada",
      categoria: "operacional",
      operadorId: actor._id,
      operadorNomeSnapshot: actor.name,
      timestamp: new Date(fact.at).toISOString(),
      payload: JSON.stringify({
        ...(operationalDirect
          ? {
              summary: data.cancelAll
                ? "Pedido cancelado"
                : serviceChangeSummary(data.source.items, data.items),
              screen:
                order.modalidadeAtendimento === "mesa"
                  ? "Mesas · Pedido"
                  : "Balcão · Pedido",
              previousTotalCents: data.source.totalCents,
            }
          : {}),
        ...(modalityTransfer
          ? {
              summary: `Atendimento transferido de ${operationalModalityLabel(modalityTransfer.from)} para ${operationalModalityLabel(modalityTransfer.to)}`,
              screen:
                modalityTransfer.to === "delivery" ? "Delivery" : "Balcão",
              from: modalityTransfer.from,
              to: modalityTransfer.to,
              previousTotalCents: data.source.totalCents,
            }
          : {}),
        changeId: change._id,
        reason: change.reason,
        before: JSON.parse(change.before),
        after: data.items,
        totalCents: data.totalCents,
      }),
    });
  }
  await printProductionOnSend(ctx, args.unit, change.order, actor);
  const record = await financialRecord(ctx, args.unit, change.order);
  if (record) {
    const changedTotal = data.totalCents !== data.source.totalCents;
    const patch = {
      adjustmentVersion: (record.adjustmentVersion ?? 0) + 1,
      refundNotice: nextRefundNotice(
        record,
        change,
        data.totalCents,
        data.source.totalCents,
      ),
      version: record.version + 1,
      updatedAt: fact.at,
      ...(changedTotal
        ? {
            state: "pending" as const,
            checked: undefined,
            finalized: undefined,
            cashAccountedCents:
              record.cashAccountedCents ??
              (record.checked?.differenceCents === 0
                ? record.checked.cashCents
                : 0),
            fundAccountedCents:
              record.fundAccountedCents ??
              (record.checked?.differenceCents === 0 ? totalFunds(record) : 0),
            settledThroughAt:
              record.settledThroughAt ??
              (record.checked?.differenceCents === 0
                ? record.checked.fact.at
                : undefined),
            ...(record.checked?.differenceCents === 0
              ? { settlementPending: false }
              : {}),
            accountedTotalCents:
              record.accountedTotalCents ??
              (record.saleId
                ? (await ctx.db.get(record.saleId))?.totalCents
                : undefined),
          }
        : {}),
      ...(newWork
        ? {
            served: undefined,
            finalized: undefined,
            ...(!changedTotal
              ? {
                  state:
                    record.state === "finalized"
                      ? ("settled" as const)
                      : record.state,
                }
              : {}),
          }
        : {}),
    };
    await ctx.db.patch(record._id, patch);
    if (!changedTotal && record.saleId)
      await postAccounting(ctx, {
        unit: args.unit,
        order: change.order,
        saleId: record.saleId,
        sourceKey: `reclassification:${change._id}`,
        kind: "reclassification",
        total: data.totalCents,
        previous: data.totalCents,
        fact,
      });
    await ctx.db.insert("orderFinancialEvents", {
      unit: args.unit,
      orderKey: record.orderKey,
      actor: fact.actor,
      version: patch.version,
      at: fact.at,
      action: "order_adjusted",
      before: JSON.stringify(record),
      after: JSON.stringify({ ...record, ...patch }),
      note: change.reason,
    });
  } else if (data.cancelAll || data.totalCents === 0)
    await ctx.db.insert("orderFinancialRecords", {
      unit: args.unit,
      order: change.order,
      orderKey: change.orderKey,
      version: 1,
      state: "pending",
      updatedAt: fact.at,
      adjustmentVersion: 1,
    });
  if (newWork) {
    const dispatch = await dispatchForOrder(ctx, args.unit, change.order);
    if (dispatch?.delivered) {
      await ctx.db.patch(dispatch._id, {
        state: "assigned",
        departed: undefined,
        delivered: undefined,
        outingKey: undefined,
        returnOpen: undefined,
        storeReturn: undefined,
        version: dispatch.version + 1,
      });
      await ctx.db.insert("orderDispatchEvents", {
        dispatchId: dispatch._id,
        unit: args.unit,
        order: change.order,
        actor: fact.actor,
        action: "assign",
        timestamp: fact.at,
        version: dispatch.version + 1,
        before: {
          ...(dispatch.outingKey ? { outingKey: dispatch.outingKey } : {}),
          ...(dispatch.storeReturn
            ? { storeReturn: dispatch.storeReturn }
            : {}),
          id: dispatch._id,
          state: dispatch.state,
          version: dispatch.version,
          assignedTo: dispatch.assignedTo,
          assignedName: dispatch.assignedName,
          assigned: dispatch.assigned,
          departed: dispatch.departed ?? null,
          delivered: dispatch.delivered ?? null,
          issue: dispatch.issue ?? null,
        },
        after: {
          id: dispatch._id,
          state: "assigned",
          version: dispatch.version + 1,
          assignedTo: dispatch.assignedTo,
          assignedName: dispatch.assignedName,
          assigned: dispatch.assigned,
          departed: null,
          delivered: null,
          issue: dispatch.issue ?? null,
        },
        note: change.reason,
      });
    }
  }
  if (previousConference?.released && !data.cancelAll) {
    const updated = await conferenceSource(ctx, args.unit, change.order);
    if (updated.destination === "delivery" && !updated.cancelled)
      await recordCourierCorrection(ctx, {
        conference: previousConference,
        change,
        before: data.source.items,
        after: data.items,
        fingerprint: updated.fingerprint,
        fact,
        number: data.source.number,
      });
  }
  await syncFinancialCompletion(ctx, args.unit, change.order, fact);
  return { exchangeItemKey };
}
// DEC436: this exception is deliberately narrower than the commercial editor.
// Prices and quantities still pass through the existing authoritative resolver.
async function tableExchangeAccess(
  ctx: Ctx,
  args: Scope,
  order: BasketOrder,
  trustedActor?: Doc<"operators">,
) {
  const actor = trustedActor ?? (await authorize(ctx, args, order)),
    current = await state(ctx, args, order);
  if (
    order.kind !== "presencial" ||
    args.mode !== "atendimento" ||
    !hasOperationalRole(actor, ["gerente", "atendente", "caixa"], args.unit)
  )
    throw new ConvexError("client_forbidden");
  if (
    !actor.active ||
    (!actor.units.includes(args.unit) && !actor.units.includes("*")) ||
    (await readCorrectionCoverage(ctx, args.unit, actor._id, "separacao"))
      ?.available === false
  )
    throw new ConvexError("client_forbidden");
  const pedido = await ctx.db.get(order.pedidoId),
    comanda = pedido?.presencialComandaId
      ? await ctx.db.get(pedido.presencialComandaId)
      : null;
  const finance = current.finance;
  if (
    !pedido ||
    pedido.modalidadeAtendimento !== "mesa" ||
    current.source.cancelled ||
    ["pago", "cancelado"].includes(pedido.status) ||
    (comanda && comanda.state !== "aberta") ||
    finance?.receipt ||
    finance?.supplements?.length ||
    finance?.refunds?.length ||
    finance?.fund ||
    finance?.additionalFunds?.length ||
    finance?.saleId ||
    finance?.checked ||
    finance?.finalized ||
    finance?.state === "settled" ||
    finance?.state === "finalized" ||
    (await ctx.db
      .query("vendas")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
      .first())
  )
    throw new ConvexError("change_authorization_required");
  const eligible = [];
  for (const item of current.source.items) {
    const row = await ctx.db.get(item.key as Id<"itensPedido">),
      product = await ctx.db.get(item.productId),
      category = product ? await ctx.db.get(product.categoryId) : null;
    if (
      row?.statusProducao === "pronto" &&
      row.presencialSentAt !== undefined &&
      row.presencialWorkSector === "atendimento" &&
      product?.active &&
      product.origin === "revendido" &&
      category?.active &&
      category.slug === "bebidas" &&
      productionStationFor(product, category) === "separacao" &&
      (item.saleUnit ?? "unidade") === "unidade"
    )
      eligible.push(item);
  }
  return { actor, current, pedido, eligible };
}
export async function prepareTableExchange(
  ctx: Ctx,
  args: Scope,
  order: BasketOrder,
  itemKey: string,
  replacement: BagInput,
  quantity: number,
  trustedActor?: Doc<"operators">,
) {
  const access = await tableExchangeAccess(ctx, args, order, trustedActor),
    old = access.eligible.find((i) => i.key === itemKey);
  if (
    !old ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > old.quantity ||
    replacement.quantity !== quantity ||
    replacement.pizza ||
    replacement.complements.length ||
    replacement.upgradeKey
  )
    throw new ConvexError("change_invalid");
  const resolved = await resolveOperationalItem(ctx, replacement, args.unit),
    product = await ctx.db.get(resolved.productId),
    category = await ctx.db.get(resolved.categoryId);
  if (
    !product?.active ||
    product.origin !== "revendido" ||
    !category?.active ||
    category.slug !== "bebidas" ||
    productionStationFor(product, category) !== "separacao" ||
    (resolved.saleUnit ?? "unidade") !== "unidade"
  )
    throw new ConvexError("change_authorization_required");
  if (
    old.productId === resolved.productId &&
    old.configuration?.option?.key === resolved.option?.key &&
    old.configuration?.legacySizeLabel === resolved.legacySizeLabel
  )
    throw new ConvexError("change_invalid");
  const addition = {
    ...replacement,
    itemKey: "table-exchange",
    expectedUnitCents: resolved.unitCents,
  };
  const input = {
    lines: access.current.source.items.map((i) => ({
      key: i.key,
      quantity: i.key === itemKey ? i.quantity - quantity : i.quantity,
      unitCents: i.unitCents,
      note: i.note,
    })),
    additions: [addition],
    additionPrices: [{ key: addition.itemKey, unitCents: resolved.unitCents }],
  };
  const data = await preview(ctx, args, order, input);
  const fingerprint = await taskHash([data.fingerprint, input]);
  return { ...access, old, resolved, input, data, fingerprint };
}
export async function executeTableExchange(
  ctx: MutationCtx,
  args: Scope,
  order: BasketOrder,
  itemKey: string,
  replacement: BagInput,
  quantity: number,
  expectedFingerprint: string,
  note: string,
) {
  const prepared = await prepareTableExchange(
    ctx,
    args,
    order,
    itemKey,
    replacement,
    quantity,
  );
  if (prepared.fingerprint !== expectedFingerprint)
    throw new ConvexError("change_conflict");
  const recorded = { actor: taskActor(prepared.actor), at: Date.now() };
  const id = await ctx.db.insert("orderChanges", {
    unit: args.unit,
    order,
    orderKey: dispatchKey(order),
    version: 2,
    state: "approved",
    reason: note,
    requested: recorded,
    decided: recorded,
    decisionNote: "Troca própria elegível · preço oficial",
    sourceFingerprint: prepared.data.fingerprint,
    before: prepared.data.before,
    input: prepared.input,
    items: prepared.data.items,
    previousTotalCents: prepared.current.source.totalCents,
    totalCents: prepared.data.totalCents,
    deliveryCents: prepared.data.deliveryCents,
    cancelAll: false,
  });
  const change = (await ctx.db.get(id))!;
  const result = await apply(
    ctx,
    args,
    change,
    prepared.actor,
    prepared.data,
    recorded,
    { itemKey, additionKey: prepared.input.additions[0].itemKey },
  );
  if (!result.exchangeItemKey) throw new ConvexError("change_invalid");
  await ctx.db.insert("orderChangeEvents", {
    unit: args.unit,
    changeId: id,
    orderKey: dispatchKey(order),
    actor: recorded.actor,
    at: recorded.at,
    action: "approved",
    version: 2,
    before: prepared.data.before,
    after: JSON.stringify(await ctx.db.get(id)),
    note,
  });
  return {
    changeId: id,
    itemKey: result.exchangeItemKey,
    itemName: prepared.resolved.name,
    previousUnitCents: prepared.old.unitCents,
    unitCents: prepared.resolved.unitCents,
    previousTotalCents: prepared.current.source.totalCents,
    totalCents: prepared.data.totalCents,
  };
}
export const exchangeContext = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    try {
      const data = await tableExchangeAccess(ctx, args, args.order);
      const products = await ctx.db.query("products").collect();
      const productIds = [];
      for (const product of products) {
        const category = await ctx.db.get(product.categoryId);
        if (
          product.active &&
          product.origin === "revendido" &&
          category?.active &&
          category.slug === "bebidas" &&
          productionStationFor(product, category) === "separacao"
        )
          productIds.push(String(product._id));
      }
      const context = await correctionTaskContext(ctx, args);
      return {
        eligible: true,
        actorId: data.actor._id,
        actorName: data.actor.name,
        number: data.current.source.number,
        customer: data.current.source.customer,
        table: String(data.pedido.mesaNumeroSnapshot ?? ""),
        items: data.eligible.map((item) => ({
          ...item,
          recipients: [
            { id: data.actor._id, name: data.actor.name },
            ...(
              context.items.find((i) => i.key === item.key)?.recipientOptions ??
              []
            )
              .filter(
                (p) =>
                  p.id !== data.actor._id &&
                  hasOperationalRole(
                    p.role,
                    ["gerente", "atendente", "caixa"],
                    args.unit,
                  ),
              )
              .map((p) => ({ id: p.id, name: p.name })),
          ],
        })),
        productIds,
      };
    } catch (error) {
      if (
        error instanceof ConvexError &&
        [
          "change_authorization_required",
          "client_forbidden",
          "change_unavailable",
        ].includes(String(error.data))
      )
        return { eligible: false, items: [], productIds: [] };
      throw error;
    }
  },
});
const exchangeSelection = {
  ...scope,
  order: basketOrder,
  itemKey: v.string(),
  replacement: bagInputValidator,
  quantity: v.number(),
};
export const exchangePreview = query({
  args: exchangeSelection,
  handler: async (ctx, args) => {
    const data = await prepareTableExchange(
      ctx,
      args,
      args.order,
      args.itemKey,
      args.replacement,
      args.quantity,
    );
    return {
      fingerprint: data.fingerprint,
      itemName: data.resolved.name,
      quantity: args.quantity,
      previousUnitCents: data.old.unitCents,
      unitCents: data.resolved.unitCents,
      previousTotalCents: data.current.source.totalCents,
      totalCents: data.data.totalCents,
    };
  },
});
export const exchange = mutation({
  args: {
    ...exchangeSelection,
    expectedFingerprint: v.string(),
    reason: v.string(),
    attachmentIds: reasonAttachmentIds,
    deliver: v.boolean(),
    recipientId: v.optional(v.id("operators")),
    destination: v.optional(v.union(v.literal("sender"), v.literal("table"))),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeCorrection(ctx, args.credential, args.unit),
      operation = await taskOperation(ctx, actor, args, args);
    if (operation.previous) {
      const row = await ctx.db.get(operation.previous.taskId);
      if (!row || row.reported.actor.operatorId !== actor._id)
        throw new ConvexError("client_forbidden");
      return {
        id: row._id,
        version: operation.previous.version,
        state: row.state,
      };
    }
    const hasAudio = await attachReasonMedia(ctx, {
      ids: args.attachmentIds,
      actor,
      unit: args.unit,
      order: args.order,
      purpose: "correction_task",
    });
    if (!hasOperationalReason(args.reason, hasAudio))
      throw new ConvexError("change_note_required");
    const before = await correctionOrder(ctx, args.unit, args.order),
      original = before.items.find((i) => i.key === args.itemKey);
    if (!original) throw new ConvexError("change_invalid");
    const pendingTasks = await ctx.db
      .query("orderCorrectionTasks")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order)),
      )
      .collect();
    const conference = await conferenceForOrder(ctx, args.unit, args.order);
    if (
      pendingTasks.some(
        (task) =>
          !correctionTaskClosed(task) &&
          (task.itemKey === args.itemKey ||
            task.replacementItemKey === args.itemKey),
      ) ||
      (conference &&
        activeCorrections(conference).some(
          (issue) => issue.itemKey === args.itemKey,
        ))
    )
      throw new ConvexError("change_conflict");
    if (args.recipientId && args.recipientId !== actor._id) {
      if (args.deliver) throw new ConvexError("client_forbidden");
      const quote = await prepareTableExchange(
        ctx,
        args,
        args.order,
        args.itemKey,
        args.replacement,
        args.quantity,
      );
      if (quote.fingerprint !== args.expectedFingerprint)
        throw new ConvexError("change_conflict");
      const context = await correctionTaskContext(ctx, args),
        selected = context.items
          .find((i) => i.key === args.itemKey)
          ?.recipientOptions.find((p) => p.id === args.recipientId),
        recipient = selected ? await ctx.db.get(selected.id) : null;
      if (
        !recipient ||
        !hasOperationalRole(
          recipient,
          ["gerente", "atendente", "caixa"],
          args.unit,
        )
      )
        throw new ConvexError("correction_recipient_unavailable");
      const recorded = { actor: taskActor(actor), at: Date.now() };
      const id = await ctx.db.insert("orderCorrectionTasks", {
        unit: args.unit,
        order: args.order,
        orderKey: conferenceKey(args.order),
        version: 1,
        state: "pending",
        number: before.number,
        customer: before.customer,
        channel: before.channel,
        ...(before.table ? { table: before.table } : {}),
        itemKey: original.key,
        productId: original.productId,
        itemName: original.name,
        quantity: args.quantity,
        station: "separacao",
        recipient: taskActor(recipient),
        destination: args.destination ?? "sender",
        reason: args.reason.trim(),
        ...(args.attachmentIds?.length
          ? { attachmentIds: args.attachmentIds }
          : {}),
        reported: recorded,
        requiresAuthorization: false,
        itemFingerprint: original.fingerprint,
        updatedAt: recorded.at,
        exchangeInput: quote.input.additions[0],
        exchangeQuantity: args.quantity,
        replacementItemName: quote.resolved.name,
        previousUnitCents: quote.old.unitCents,
        unitCents: quote.resolved.unitCents,
        previousTotalCents: quote.current.source.totalCents,
        totalCents: quote.data.totalCents,
      });
      const row = (await ctx.db.get(id))!;
      await recordTaskEvent(
        ctx,
        row,
        "requested",
        actor,
        args.reason.trim(),
        null,
        args.attachmentIds,
      );
      return finishTaskOperation(
        ctx,
        row,
        actor,
        args.operationId,
        operation.fingerprint,
      );
    }
    const result = await executeTableExchange(
      ctx,
      args,
      args.order,
      args.itemKey,
      args.replacement,
      args.quantity,
      args.expectedFingerprint,
      args.reason.trim(),
    );
    const after = await correctionOrder(ctx, args.unit, args.order),
      item = after.items.find((i) => i.key === result.itemKey);
    if (!item) throw new ConvexError("change_invalid");
    const recorded = { actor: taskActor(actor), at: Date.now() };
    const id = await ctx.db.insert("orderCorrectionTasks", {
      unit: args.unit,
      order: args.order,
      orderKey: conferenceKey(args.order),
      version: 1,
      state: args.deliver ? "delivered" : "received",
      number: before.number,
      customer: before.customer,
      channel: before.channel,
      ...(before.table ? { table: before.table } : {}),
      itemKey: original.key,
      productId: original.productId,
      itemName: original.name,
      quantity: args.quantity,
      station: "separacao",
      recipient: taskActor(actor),
      destination: "table",
      reason: args.reason.trim(),
      ...(args.attachmentIds?.length
        ? { attachmentIds: args.attachmentIds }
        : {}),
      reported: recorded,
      requiresAuthorization: false,
      corrected: recorded,
      received: recorded,
      ...(args.deliver ? { delivered: recorded } : {}),
      itemFingerprint: item.fingerprint,
      updatedAt: recorded.at,
      changeId: result.changeId,
      replacementItemKey: result.itemKey,
      replacementItemName: result.itemName,
      previousUnitCents: result.previousUnitCents,
      unitCents: result.unitCents,
      previousTotalCents: result.previousTotalCents,
      totalCents: result.totalCents,
    });
    const row = (await ctx.db.get(id))!;
    await recordTaskEvent(
      ctx,
      row,
      args.deliver ? "exchange_delivered" : "exchange",
      actor,
      args.reason.trim(),
      {
        item: original,
        prices: {
          unitCents: result.previousUnitCents,
          totalCents: result.previousTotalCents,
        },
      },
      args.attachmentIds,
    );
    return finishTaskOperation(
      ctx,
      row,
      actor,
      args.operationId,
      operation.fingerprint,
    );
  },
});

export const setExecutionGrant = mutation({
  args: {
    ...scope,
    id: v.id("orderChanges"),
    expectedVersion: v.number(),
    enabled: v.boolean(),
    minutes: v.union(v.literal(10), v.literal(30)),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!isManagerRole(actor.role)) throw new ConvexError("client_forbidden");
    const change = await ctx.db.get(args.id);
    if (!change || change.unit !== args.unit || !change.requiresExecutionGrant ||
        change.state !== "pending" || change.version !== args.expectedVersion)
      throw new ConvexError("change_conflict");
    const at = Date.now();
    const fact = { at, actor: taskActor(actor) };
    const previous = change.executionGrant;
    const active = previous && !previous.revoked && !previous.used && previous.expiresAt > at;
    if (args.enabled === Boolean(active)) return { version: change.version };
    const note = args.enabled ? reason(args.note) : "Liberação revogada";
    const executionGrant = args.enabled
      ? { issued: fact, reason: note, expiresAt: at + args.minutes * 60_000 }
      : { ...previous!, revoked: fact };
    const version = change.version + 1;
    await ctx.db.patch(change._id, { executionGrant, version });
    await ctx.db.insert("orderChangeEvents", {
      unit: args.unit, changeId: change._id, orderKey: change.orderKey,
      actor: fact.actor, at, version, note,
      action: args.enabled ? "execution_granted" : "execution_revoked",
      before: JSON.stringify(previous ?? null), after: JSON.stringify(executionGrant),
    });
    return { version };
  },
});

export const decide = mutation({
  args: {
    ...scope,
    id: v.id("orderChanges"),
    expectedVersion: v.number(),
    approve: v.boolean(),
    note: v.string(),
    operationId: v.string(),
    executeGrant: v.optional(v.literal(true)),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!args.executeGrant && !isManagerRole(actor.role)) throw new ConvexError("client_forbidden");
    if (!/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("change_invalid");
    const note = reason(args.note, !args.approve),
      fingerprint = JSON.stringify({
        id: args.id,
        version: args.expectedVersion,
        approve: args.approve,
        note,
        ...(args.executeGrant ? { executeGrant: true } : {}),
      });
    const previous = await ctx.db
      .query("orderChangeOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("change_conflict");
      return { id: previous.changeId, version: previous.version };
    }
    const change = await ctx.db.get(args.id);
    if (
      !change ||
      change.unit !== args.unit ||
      change.state !== "pending" ||
      change.version !== args.expectedVersion
    )
      throw new ConvexError("change_conflict");
    if (change.cancelAll) reason(note);
    const grant = change.executionGrant;
    if (args.executeGrant) {
      if (!args.approve || args.mode !== "atendimento" ||
          !hasOperationalRole(actor, ["atendente"], args.unit) ||
          change.requested.actor.operatorId !== actor._id)
        throw new ConvexError("client_forbidden");
      if (!change.requiresExecutionGrant || !grant || grant.revoked || grant.used || grant.expiresAt <= Date.now())
        throw new ConvexError("change_execution_grant_required");
    } else if (args.approve && change.requiresExecutionGrant) {
      throw new ConvexError("change_execution_grant_required");
    }
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    if (args.approve) {
      const data = await preview(ctx, args, change.order, change.input);
      if (
        data.fingerprint !== change.sourceFingerprint ||
        comparableChangedItems(data.items) !==
          comparableChangedItems(change.items) ||
        (args.executeGrant && !(await isPreparationConfigurationChange(ctx, change.order, change.input, data)))
      )
        throw new ConvexError("change_conflict");
      if (args.executeGrant && grant!.expiresAt <= Date.now())
        throw new ConvexError("change_execution_grant_required");
      await apply(ctx, args, change, actor, data, fact);
    }
    const patch = {
      state: args.approve ? ("approved" as const) : ("rejected" as const),
      ...(args.approve
        ? {
            appliedItems: (await changeSource(ctx, args.unit, change.order))
              .items,
          }
        : {}),
      version: change.version + 1,
      decided: fact,
      decisionNote: note,
      ...(args.executeGrant && grant ? { executionGrant: { ...grant, used: fact } } : {}),
    };
    await ctx.db.patch(change._id, patch);
    await ctx.db.insert("orderChangeEvents", {
      unit: args.unit,
      changeId: change._id,
      orderKey: change.orderKey,
      actor: fact.actor,
      at: fact.at,
      action: patch.state,
      version: patch.version,
      before: JSON.stringify(change),
      after: JSON.stringify({ ...change, ...patch }),
      note,
    });
    await ctx.db.insert("orderChangeOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
      changeId: change._id,
      version: patch.version,
    });
    return { id: change._id, version: patch.version };
  },
});
