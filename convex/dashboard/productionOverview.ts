import { ConvexError, v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { recipe } from "../catalog/preparationRecipe";
import { formatSaleQuantity, type SaleUnit } from "../catalog/saleQuantity";
import { operationalProgress } from "../catalog/trackingProgress";
import { assignedOrderSector } from "../venda/presencialClassification";

export const productionOrderRef = v.union(
  v.object({
    kind: v.literal("catalog"),
    id: v.id("catalogOperationalOrders"),
  }),
  v.object({ kind: v.literal("pdv"), id: v.id("pedidos") }),
);
type OrderRef = typeof productionOrderRef.type;
type Channel = "delivery" | "presencial";
type ProductionOrder = {
  order: OrderRef;
  number: string;
  place: string | null;
  time: number;
  items: number;
  limited?: boolean;
};

const readLimit = 200;
const workQuantity = (quantity: number, saleUnit?: SaleUnit) =>
  saleUnit === "kg" ? 1 : quantity;
const pdvSaleUnit = (item: Doc<"itensPedido">) =>
  item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit;

function pdvChannel(row: Doc<"pedidos">, unit: string): Channel | null {
  if (
    row.unit !== unit ||
    row.statusEntidade !== "ativo" ||
    row.adjustmentCancelled ||
    ["pago", "cancelado"].includes(row.status)
  )
    return null;
  const sector = assignedOrderSector(row);
  if (sector === "delivery" && unit === "matriz") return "delivery";
  return sector === "mesa" || sector === "balcao" ? "presencial" : null;
}

function pdvTime(order: Doc<"pedidos">, item: Doc<"itensPedido">) {
  const opened = Date.parse(order.dataAbertura);
  return (
    item.presencialSentAt ??
    (Number.isFinite(opened) ? opened : order._creationTime)
  );
}

async function catalogKitchen(
  ctx: QueryCtx,
  row: Doc<"catalogOperationalOrders">,
  unit: string,
) {
  if (
    unit !== "matriz" ||
    row.unit !== unit ||
    row.state !== "aceito" ||
    row.cancelled ||
    row.kitchenActive === false ||
    !row.routes.some((route) => route.sector === "cozinha") ||
    !operationalProgress(row).sectors.some(
      (sector) => sector.sector === "cozinha" && sector.state !== "complete",
    )
  )
    return null;
  const request = await ctx.db.get(row.requestId);
  if (
    !request ||
    request.unit !== unit ||
    row.receipt.unit !== unit ||
    row.receipt.requestId !== row.requestId ||
    request.acceptedOrderId !== row._id ||
    request.attendanceState !== "aceito"
  )
    throw new ConvexError("attendance_inconsistent_link");
  if (request.cancelled) return null;
  const states = new Map(
    row.workItems?.map((item) => [item.itemKey, item.state]),
  );
  const items = new Map(
    row.receipt.bag.items.map((item) => [item.itemKey, item]),
  );
  return row.routes
    .filter((route) => route.sector === "cozinha")
    .map((route) => {
      const item = items.get(route.itemKey);
      if (!item || route.name !== item.name || route.quantity !== item.quantity)
        throw new ConvexError("attendance_inconsistent_link");
      return { item, ready: states.get(item.itemKey) === "complete" };
    });
}

export async function readProductionOverview(ctx: QueryCtx, unit: string) {
  const delivery: ProductionOrder[] = [];
  const presencial: ProductionOrder[] = [];
  const [online, physical] = await Promise.all([
    unit === "matriz"
      ? ctx.db
          .query("catalogOperationalOrders")
          .withIndex("by_unit_state_time", (q) =>
            q.eq("unit", unit).eq("state", "aceito"),
          )
          .filter((q) => q.neq(q.field("kitchenActive"), false))
          .take(readLimit + 1)
      : [],
    ctx.db
      .query("itensPedido")
      .withIndex("by_presencial_work", (q) =>
        q
          .eq("unit", unit)
          .eq("presencialWorkSector", "cozinha")
          .eq("statusProducao", "em_producao"),
      )
      .take(readLimit + 1),
  ]);
  for (const row of online.slice(0, readLimit)) {
    const kitchen = await catalogKitchen(ctx, row, unit);
    const items =
      kitchen?.reduce(
        (sum, { item, ready }) =>
          sum + (ready ? 0 : workQuantity(item.quantity, item.saleUnit)),
        0,
      ) ?? 0;
    if (items > 0)
      delivery.push({
        order: { kind: "catalog", id: row._id },
        number: row.receipt.protocol,
        place: null,
        time: row.acceptedAt,
        items,
      });
  }
  const byOrder = new Map<string, Doc<"itensPedido">[]>();
  for (const item of physical.slice(0, readLimit)) {
    if (item.statusEntidade !== "ativo") continue;
    const group = byOrder.get(item.pedidoId);
    if (group) group.push(item);
    else byOrder.set(item.pedidoId, [item]);
  }
  for (const items of byOrder.values()) {
    const row = await ctx.db.get(items[0].pedidoId);
    const channel = row ? pdvChannel(row, unit) : null;
    if (!row || !channel) continue;
    const target = channel === "delivery" ? delivery : presencial;
    target.push({
      order: { kind: "pdv", id: row._id },
      number: row.numero,
      place:
        channel === "delivery"
          ? null
          : row.modalidadeAtendimento === "mesa"
            ? row.mesaNumeroSnapshot === undefined
              ? "Mesa"
              : `Mesa ${String(row.mesaNumeroSnapshot).padStart(2, "0")}`
            : "Balcão",
      time: Math.min(...items.map((item) => pdvTime(row, item))),
      items: items.reduce(
        (sum, item) => sum + workQuantity(item.quantidade, pdvSaleUnit(item)),
        0,
      ),
      ...(physical.length > readLimit ? { limited: true } : {}),
    });
  }
  const channelData = (orders: ProductionOrder[], limited: boolean) => ({
    orders: orders.sort(
      (a, b) => a.time - b.time || a.number.localeCompare(b.number),
    ),
    items: orders.reduce((sum, order) => sum + order.items, 0),
    limited,
  });
  const pdvLimited = physical.length > readLimit;
  return {
    delivery: channelData(
      delivery,
      online.length > readLimit || (unit === "matriz" && pdvLimited),
    ),
    presencial: channelData(presencial, pdvLimited),
  };
}

function pdvRecipe(item: Doc<"itensPedido">) {
  const note = item.observacaoItem ?? item.catalogSnapshot?.customerNote;
  if (item.configurationSnapshot) {
    const configured = recipe(item.configurationSnapshot);
    return { ...configured, note: note ?? configured.note };
  }
  const selected = item.catalogSnapshot?.selectedOption;
  return {
    size: selected?.label ?? null,
    sizeLabel:
      selected && selected.optionType !== "tamanho" ? "Opção" : "Tamanho",
    border: null,
    note: note ?? "",
    sections: [
      {
        label: "",
        description: null,
        additions: [
          ...(item.catalogSnapshot?.complements?.map(
            (part) =>
              `${formatSaleQuantity(part.quantity)} ${part.itemNameSnapshot}`,
          ) ??
            item.adicionais?.map(
              (part) =>
                `${formatSaleQuantity(part.quantidade)} ${part.nomeSnapshot}`,
            ) ??
            []),
          ...(item.catalogSnapshot?.upgrade
            ? [item.catalogSnapshot.upgrade.nameSnapshot]
            : []),
        ],
        removals: [],
      },
    ],
  };
}

export async function readProductionOrder(
  ctx: QueryCtx,
  unit: string,
  order: OrderRef,
) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.id);
    const items = row ? await catalogKitchen(ctx, row, unit) : null;
    if (!items?.some(({ ready }) => !ready)) return null;
    return items.map(({ item, ready }) => ({
      key: item.itemKey,
      name: item.name,
      quantity: item.quantity,
      saleUnit: item.saleUnit ?? null,
      ready,
      recipe: recipe(item),
    }));
  }
  const row = await ctx.db.get(order.id);
  if (!row || !pdvChannel(row, unit)) return null;
  const items = (
    await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
      .collect()
  ).filter(
    (item) =>
      item.unit === unit &&
      item.statusEntidade === "ativo" &&
      item.presencialWorkSector === "cozinha" &&
      ["em_producao", "pronto"].includes(item.statusProducao),
  );
  if (!items.some((item) => item.statusProducao === "em_producao")) return null;
  return items.map((item) => ({
    key: item._id,
    name: item.nomeProdutoSnapshot,
    quantity: item.quantidade,
    saleUnit: pdvSaleUnit(item) ?? null,
    ready: item.statusProducao === "pronto",
    recipe: pdvRecipe(item),
  }));
}
