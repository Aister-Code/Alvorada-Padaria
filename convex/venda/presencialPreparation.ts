import { readQueuePage } from "../operations/filteredQueuePage";
import { formatSaleQuantity } from "../catalog/saleQuantity";
import {
  canCoordinatePaperItem,
  seedPaperProducers,
} from "../operations/paperPreparationModel";
import { internalQuery } from "../_generated/server";
import { readPreparationCompletion } from "../operations/preparationCompletion";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import { enqueueConference } from "../operations/fulfillment";
import { printProductionOnSend } from "../operations/productionPrints";
import { presencialWorkNoticeToken } from "../operations/queueNoticeModel";
import { productionStationFor } from "../production/contracts";
import {
  assignedStations,
  canWork,
  stationForItem,
} from "../production/stations";
import { isManagerRole } from "../auth/rolePermissions";
import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { productionSectorFor } from "../catalog/attendanceContracts";
import { checkVersion, event, operation } from "./presencialUtils";

type Scope = {
  credential: string;
  unit: string;
  sector: "cozinha" | "atendimento";
};
const access = {
  credential: v.string(),
  unit: v.string(),
  sector: v.union(v.literal("cozinha"), v.literal("atendimento")),
};
async function authorize(ctx: QueryCtx | MutationCtx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  const roles =
    args.sector === "cozinha"
      ? ["gerente", "producao", "atendente", "caixa"]
      : ["gerente", "atendente", "caixa"];
  if (
    !args.unit ||
    args.unit === "*" ||
    !hasOperationalRole(
      session.operator,
      args.unit === "matriz"
        ? roles
        : args.sector === "cozinha"
          ? ["gerente", "producao"]
          : ["gerente", "atendente"],
    ) ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (
    args.unit === "matriz" &&
    !(await assignedStations(ctx, session.operator, args.unit)).some(
      (station) =>
        (station === "separacao" ? "atendimento" : "cozinha") === args.sector,
    )
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
function presencial(order: Doc<"pedidos">) {
  return (
    !order.adjustmentCancelled &&
    ((["balcao", "garcom"].includes(order.canalOrigem) &&
      ["consumo_local", "retirada", "mesa"].includes(
        order.modalidadeAtendimento,
      )) ||
      (order.unit === "matriz" &&
        order.modalidadeAtendimento === "delivery")) &&
    !["pago", "cancelado"].includes(order.status)
  );
}
export async function enqueuePresencialItems(
  ctx: MutationCtx,
  order: Doc<"pedidos">,
  actor: Doc<"operators">,
  selected: Id<"itensPedido">[],
) {
  if (
    !presencial(order) ||
    !selected.length ||
    new Set(selected).size !== selected.length
  )
    throw new ConvexError("mesas_invalid");
  for (const id of selected) {
    const item = await ctx.db.get(id);
    if (
      !item ||
      item.unit !== order.unit ||
      item.pedidoId !== order._id ||
      item.statusEntidade !== "ativo"
    )
      throw new ConvexError("client_unavailable");
    if (item.presencialSentAt !== undefined) continue; // A later round never dispatches an earlier item again.
    const product = await ctx.db.get(item.produtoId),
      category = product ? await ctx.db.get(product.categoryId) : null;
    const station =
      product?.active && category?.active
        ? productionStationFor(product, category, Boolean(order.encomenda))
        : null;
    const sector =
      product?.active && category?.active
        ? station === "padaria"
          ? "cozinha"
          : productionSectorFor(product, category)
        : null;
    if (!sector) throw new ConvexError("mesas_route");
    await ctx.db.patch(item._id, {
      presencialWorkSector: sector,
      ...(station ? { presencialWorkStation: station } : {}),
      presencialWorkVersion: 1,
      presencialSentAt: Date.now(),
      presencialSentBy: actor._id,
      statusProducao: "em_producao",
    });
  }
  await ctx.db.patch(order._id, {
    status: "em_producao",
    conferenceRequired: true,
  });
  await seedPaperProducers(
    ctx,
    order.unit,
    { kind: "presencial", pedidoId: order._id },
    actor,
  );
  await enqueueConference(
    ctx,
    order.unit,
    { kind: "presencial", pedidoId: order._id },
    actor,
  );
  await event(ctx, order, actor, "pedido_enviado_producao", {
    itemIds: selected,
  });
  await printProductionOnSend(
    ctx,
    order.unit,
    { kind: "presencial", pedidoId: order._id },
    actor,
  );
}
async function linkedOrder(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  id: Id<"pedidos">,
) {
  const order = await ctx.db.get(id);
  if (!order || order.unit !== unit || !presencial(order))
    throw new ConvexError("client_unavailable");
  return order;
}
const queueSearchArgs = {
  ...access,
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
};
async function workSummary(
  ctx: QueryCtx,
  order: Doc<"pedidos">,
  items: Doc<"itensPedido">[],
) {
  const item = items[0];
  if (!item) return null;
  return {
    noticeToken: await presencialWorkNoticeToken(item),
    id: item._id,
    pedidoId: order._id,
    numero: order.numero,
    name: item.nomeProdutoSnapshot,
    quantity: items.reduce((sum, part) => sum + part.quantidade, 0),
    ...(await operationalCardProjection(
      ctx,
      order.unit,
      { kind: "presencial", pedidoId: order._id },
      items.map((part) => ({
        name: part.nomeProdutoSnapshot,
        quantity: part.quantidade,
        saleUnit:
          part.configurationSnapshot?.saleUnit ??
          part.catalogSnapshot?.saleUnit,
      })),
    )),
    mesaArea: order.mesaAreaSnapshot,
    mesaNumero: order.mesaNumeroSnapshot,
    modalidade: order.modalidadeAtendimento,
    sentAt: item.presencialSentAt,
  };
}
export const queueSource = internalQuery({
  args: { ...queueSearchArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const stations = await assignedStations(ctx, actor, args.unit);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("mesas_invalid");
    const data = await readQueuePage(
      ctx.db
        .query("itensPedido")
        .withIndex("by_presencial_work", (q) =>
          q
            .eq("unit", args.unit)
            .eq("presencialWorkSector", args.sector)
            .eq("statusProducao", "em_producao"),
        )
        .order("asc"),
      args,
    );
    const page = [];
    for (const item of data.page) {
      const order = await ctx.db.get(item.pedidoId);
      if (
        !(await orderMatchesSearch(
          ctx,
          args.unit,
          { kind: "presencial", pedidoId: item.pedidoId },
          args.search,
        ))
      )
        continue;
      if (
        item.statusEntidade !== "ativo" ||
        !order ||
        order.unit !== args.unit ||
        !presencial(order)
      )
        continue;
      if (
        args.unit === "matriz" &&
        !canWork(
          stations,
          await stationForItem(ctx, item.produtoId, item.presencialWorkStation),
          isManagerRole(actor.role),
        )
      )
        continue;
      page.push((await workSummary(ctx, order, [item]))!);
    }
    return { ...data, page };
  },
});
export const queue = searchableQueue(
  queueSearchArgs,
  queueSource,
  "venda/presencialPreparation:queueSource",
);
export const detail = query({
  args: { ...access, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const stations = await assignedStations(ctx, actor, args.unit);
    const order = await linkedOrder(ctx, args.unit, args.pedidoId);
    const rows = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    if (rows.some((item) => item.unit !== args.unit))
      throw new ConvexError("client_unavailable");
    const visible = [];
    for (const item of rows)
      if (
        args.unit !== "matriz" ||
        canWork(
          stations,
          await stationForItem(ctx, item.produtoId, item.presencialWorkStation),
          isManagerRole(actor.role),
        )
      )
        visible.push(item);
    return {
      pedidoId: order._id,
      summary: await workSummary(
        ctx,
        order,
        visible.filter(
          (item) =>
            item.statusEntidade === "ativo" &&
            item.presencialWorkSector === args.sector &&
            item.presencialSentAt !== undefined,
        ),
      ),
      numero: order.numero,
      ...(order.encomenda ? { encomendaDueAt: order.encomenda.dueAt } : {}),
      mesaArea: order.mesaAreaSnapshot,
      mesaNumero: order.mesaNumeroSnapshot,
      modalidade: order.modalidadeAtendimento,
      items: visible
        .filter(
          (item) =>
            item.statusEntidade === "ativo" &&
            item.presencialWorkSector === args.sector &&
            item.presencialSentAt !== undefined,
        )
        .map((item) => ({
          id: item._id,
          name: item.nomeProdutoSnapshot,
          quantity: item.quantidade,
          saleUnit:
            item.configurationSnapshot?.saleUnit ??
            item.catalogSnapshot?.saleUnit,
          version: item.presencialWorkVersion!,
          configuration: item.configurationSnapshot,
          state: item.statusProducao,
          waitingForPreparation: item.presencialPreparationWaiting === true,
          note: item.observacaoItem ?? item.catalogSnapshot?.customerNote ?? "",
          description: item.catalogSnapshot?.productDescriptionSnapshot ?? "",
          option: item.catalogSnapshot?.selectedOption?.label,
          optionType: item.catalogSnapshot?.selectedOption?.optionType,
          additions:
            item.catalogSnapshot?.complements?.map(
              (part) =>
                `${formatSaleQuantity(part.quantity)} ${part.itemNameSnapshot}`,
            ) ??
            item.adicionais?.map(
              (part) =>
                `${formatSaleQuantity(part.quantidade)} ${part.nomeSnapshot}`,
            ) ??
            [],
          upgrade: item.catalogSnapshot?.upgrade?.nameSnapshot,
          sentAt: item.presencialSentAt,
          completedAt: item.presencialCompletedAt,
        })),
    };
  },
});
export const start = mutation({
  args: {
    ...access,
    requestId: v.string(),
    itemId: v.id("itensPedido"),
    expectedVersion: v.number(),
  },
  handler: startPresencialItem,
});
export async function startPresencialItem(
  ctx: MutationCtx,
  args: Scope & {
    requestId: string;
    itemId: Id<"itensPedido">;
    expectedVersion: number;
  },
  coordinator?: Doc<"operators">,
) {
  const actor = coordinator ?? (await authorize(ctx, args)),
    item = await ctx.db.get(args.itemId);
  if (
    !item ||
    item.unit !== args.unit ||
    item.statusEntidade !== "ativo" ||
    item.presencialWorkSector !== args.sector ||
    item.presencialSentAt === undefined
  )
    throw new ConvexError("client_unavailable");
  if (
    !coordinator &&
    args.unit === "matriz" &&
    !canWork(
      await assignedStations(ctx, actor, args.unit),
      await stationForItem(ctx, item.produtoId, item.presencialWorkStation),
      isManagerRole(actor.role),
    )
  )
    throw new ConvexError("client_forbidden");
  if (coordinator) {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (
      !session ||
      session.operator._id !== actor._id ||
      (!session.units.includes(args.unit) && !session.units.includes("*")) ||
      !(await canCoordinatePaperItem(
        ctx,
        args.unit,
        { kind: "presencial", pedidoId: item.pedidoId },
        actor,
        item._id,
        args.sector,
      ))
    )
      throw new ConvexError("client_forbidden");
  }
  const op = await operation(ctx, args, actor, "preparo_reiniciado");
  if (op.previous) return op.previous;
  checkVersion(item.presencialWorkVersion!, args.expectedVersion);
  if (
    item.statusProducao !== "em_producao" ||
    !item.presencialPreparationWaiting
  )
    throw new ConvexError("mesas_conflict");
  const order = await linkedOrder(ctx, args.unit, item.pedidoId),
    version = item.presencialWorkVersion! + 1;
  await ctx.db.patch(item._id, {
    presencialPreparationWaiting: undefined,
    presencialWorkVersion: version,
  });
  await event(ctx, order, actor, "item_preparo_iniciado", { itemId: item._id });
  return op.record(
    { version },
    { itemId: item._id, waiting: true },
    { itemId: item._id, waiting: false },
  );
}

export const complete = mutation({
  args: {
    ...access,
    requestId: v.string(),
    itemId: v.id("itensPedido"),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const result = await completePresencialItem(ctx, args),
      item = await ctx.db.get(args.itemId);
    if (!item) throw new ConvexError("client_unavailable");
    return {
      ...result,
      completion: await readPreparationCompletion(ctx, args.unit, {
        kind: "presencial",
        pedidoId: item.pedidoId,
      }),
    };
  },
});
export async function completePresencialItem(
  ctx: MutationCtx,
  args: Scope & {
    requestId: string;
    itemId: Id<"itensPedido">;
    expectedVersion: number;
  },
  coordinator?: Doc<"operators">,
) {
  const actor = coordinator ?? (await authorize(ctx, args));
  const item = await ctx.db.get(args.itemId);
  if (coordinator) {
    const access = await resolveOperatorSession(ctx, args.credential);
    if (
      !access ||
      access.operator._id !== coordinator._id ||
      (!access.units.includes(args.unit) && !access.units.includes("*")) ||
      (!isManagerRole(coordinator.role) &&
        !(await assignedStations(ctx, coordinator, args.unit)).includes(
          "separacao",
        ) &&
        !(
          item &&
          (await canCoordinatePaperItem(
            ctx,
            args.unit,
            { kind: "presencial", pedidoId: item.pedidoId },
            coordinator,
            args.itemId,
            args.sector,
          ))
        ))
    )
      throw new ConvexError("client_forbidden");
  }
  if (
    !item ||
    item.unit !== args.unit ||
    item.statusEntidade !== "ativo" ||
    item.presencialWorkSector !== args.sector ||
    item.presencialSentAt === undefined
  )
    throw new ConvexError("client_unavailable");
  if (
    !coordinator &&
    args.unit === "matriz" &&
    !canWork(
      await assignedStations(ctx, actor, args.unit),
      await stationForItem(ctx, item.produtoId, item.presencialWorkStation),
      isManagerRole(actor.role),
    )
  )
    throw new ConvexError("client_forbidden");
  const op = await operation(ctx, args, actor, "preparo_concluido");
  if (op.previous) return op.previous;
  checkVersion(item.presencialWorkVersion!, args.expectedVersion);
  if (
    item.statusProducao !== "em_producao" ||
    item.presencialPreparationWaiting
  )
    throw new ConvexError("mesas_conflict");
  const order = await linkedOrder(ctx, args.unit, item.pedidoId),
    version = item.presencialWorkVersion! + 1;
  await ctx.db.patch(item._id, {
    statusProducao: "pronto",
    presencialWorkVersion: version,
    presencialCompletedAt: Date.now(),
    presencialCompletedBy: actor._id,
  });
  await event(
    ctx,
    order,
    actor,
    args.sector === "cozinha"
      ? "item_preparo_concluido"
      : "item_separacao_concluida",
    { itemId: item._id },
  );
  const all = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  if (all.some((row) => row.unit !== args.unit))
    throw new ConvexError("client_unavailable");
  if (
    all
      .filter((row) => row.statusEntidade === "ativo")
      .every(
        (row) =>
          row.presencialSentAt !== undefined && row.statusProducao === "pronto",
      )
  ) {
    await ctx.db.patch(order._id, { status: "pronto" });
    await event(ctx, order, actor, "pedido_pronto");
  }
  return op.record(
    { version },
    { itemId: item._id, state: "em_producao" },
    { itemId: item._id, state: "pronto" },
  );
}
