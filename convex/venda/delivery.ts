import {
  legacyScope,
  authorizeLegacy,
  scopedLegacyOrder,
  assertLegacyWorkflow,
} from "./legacyAccess";
import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import {
  nativeDeliveryProjection,
  orderTotalsWithDelivery,
} from "../operations/orderDeliveryFees";
import { financialRecord } from "../operations/financeHelpers";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";

async function registrarEventoDelivery(
  ctx: MutationCtx,
  args: {
    pedidoId: Id<"pedidos">;
    unit: string;
    tipo: string;
    categoria: "operacional" | "financeiro";
    operadorId: Id<"operators">;
    operadorNomeSnapshot: string;
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  await ctx.db.insert("eventosPedido", {
    pedidoId: args.pedidoId,
    unit: args.unit,
    tipo: args.tipo,
    categoria: args.categoria,
    operadorId: args.operadorId,
    operadorNomeSnapshot: args.operadorNomeSnapshot,
    payload: args.payload ? JSON.stringify(args.payload) : undefined,
    timestamp: new Date().toISOString(),
  });
}

export const atualizarDadosDelivery = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
    clienteNomeSnapshot: v.string(),
    clienteTelefoneSnapshot: v.string(),
    enderecoEntrega: v.object({
      cep: v.string(),
      logradouro: v.string(),
      numero: v.string(),
      complemento: v.optional(v.string()),
      bairro: v.string(),
      cidade: v.string(),
      uf: v.string(),
      referencia: v.optional(v.string()),
      latitude: v.optional(v.number()),
      longitude: v.optional(v.number()),
    }),
  },
  handler: async (ctx, input): Promise<void> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId, false);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    const pedido = await ctx.db.get(args.pedidoId);
    if (!pedido)
      throw new ConvexError({
        message: "Pedido não encontrado",
        code: "NOT_FOUND",
      });
    if (pedido.status !== "aberto" && pedido.status !== "reaberto") {
      throw new ConvexError({
        message: "Pedido não está aberto para edição",
        code: "BAD_REQUEST",
      });
    }
    if (pedido.modalidadeAtendimento !== "delivery") {
      throw new ConvexError({
        message: "Pedido não é delivery",
        code: "BAD_REQUEST",
      });
    }
    const operadorNome = actor.name;
    const finance = await financialRecord(ctx, pedido.unit, {
      kind: "presencial",
      pedidoId: pedido._id,
    });
    // A paid/part-paid order must use the audited commercial change protocol.
    if (finance?.receipt || finance?.saleId || finance?.finalized)
      throw new ConvexError("change_review_required");
    const projection =
      pedido.unit === "matriz"
        ? await nativeDeliveryProjection(ctx, pedido, args.enderecoEntrega)
        : undefined;
    const items = projection
      ? await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", pedido._id))
          .collect()
      : [];
    if (items.some((item) => item.unit !== pedido.unit))
      throw new ConvexError("client_forbidden");
    const totals = projection
      ? orderTotalsWithDelivery(
          items
            .filter((item) => item.statusEntidade === "ativo")
            .reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0),
          Math.round((pedido.desconto ?? 0) * 100),
          projection.amountCents,
        )
      : undefined;
    await ctx.db.patch(args.pedidoId, {
      clienteNomeSnapshot: args.clienteNomeSnapshot,
      clienteTelefoneSnapshot: args.clienteTelefoneSnapshot,
      enderecoEntrega: args.enderecoEntrega,
      ...(projection ? { fulfillmentAdjustment: projection, ...totals } : {}),
    });
    await registrarEventoDelivery(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "delivery_dados_atualizados",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: {
        cliente: args.clienteNomeSnapshot,
        telefone: args.clienteTelefoneSnapshot,
        bairro: args.enderecoEntrega.bairro,
        ...(projection
          ? {
              previousDeliveryCents:
                pedido.fulfillmentAdjustment?.amountCents ?? null,
              deliveryCents: projection.amountCents,
              previousTotalCents: Math.round(pedido.totalLiquido * 100),
              totalCents: Math.round(totals!.totalLiquido * 100),
            }
          : {}),
      },
    });
  },
});

export const registrarSaidaMotoboy = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, input): Promise<void> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId, true);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    if (scopedOrder.unit === "matriz")
      throw new ConvexError("dispatch_unavailable");
    const pedido = await ctx.db.get(args.pedidoId);
    if (!pedido)
      throw new ConvexError({
        message: "Pedido não encontrado",
        code: "NOT_FOUND",
      });
    if (pedido.status !== "pronto") {
      throw new ConvexError({
        message: `Pedido no status "${pedido.status}" não pode sair para entrega. Precisa estar "pronto".`,
        code: "BAD_REQUEST",
      });
    }
    if (pedido.modalidadeAtendimento !== "delivery") {
      throw new ConvexError({
        message: "Apenas pedidos delivery podem sair para entrega",
        code: "BAD_REQUEST",
      });
    }
    const operadorNome = actor.name;
    await ctx.db.patch(args.pedidoId, { status: "saiu_para_entrega" });
    await registrarEventoDelivery(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "pedido_saiu_para_entrega",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: {
        cliente: pedido.clienteNomeSnapshot,
        bairro: pedido.enderecoEntrega?.bairro,
      },
    });
  },
});

export const confirmarEntregaDelivery = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, input): Promise<void> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId, true);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    if (scopedOrder.unit === "matriz")
      throw new ConvexError("dispatch_unavailable");
    const pedido = await ctx.db.get(args.pedidoId);
    if (!pedido)
      throw new ConvexError({
        message: "Pedido não encontrado",
        code: "NOT_FOUND",
      });
    if (pedido.status !== "saiu_para_entrega") {
      throw new ConvexError({
        message: `Pedido no status "${pedido.status}" não pode ser confirmado como entregue via delivery.`,
        code: "BAD_REQUEST",
      });
    }
    if (scopedOrder.modalidadeAtendimento !== "delivery")
      throw new ConvexError("dispatch_unavailable");
    const operadorNome = actor.name;
    await ctx.db.patch(args.pedidoId, {
      status: "entregue",
      operadorEntregaId: args.operadorId,
      operadorEntregaNomeSnapshot: operadorNome,
      dataFechamento: new Date().toISOString(),
    });
    await registrarEventoDelivery(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "pedido_entregue",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: {
        totalLiquido: pedido.totalLiquido,
        cliente: pedido.clienteNomeSnapshot,
        bairro: pedido.enderecoEntrega?.bairro,
      },
    });
  },
});

export const listarFilaDelivery = query({
  args: {
    ...legacyScope,
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const statusFila = ["pronto", "saiu_para_entrega"] as const;
    const resultados = await Promise.all(
      statusFila.map((status) =>
        ctx.db
          .query("pedidos")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", args.unit).eq("status", status),
          )
          .order("asc")
          .take(100),
      ),
    );
    return resultados
      .flat()
      .filter((p) => p.modalidadeAtendimento === "delivery")
      .sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura))
      .map((order) => ({
        _id: order._id,
        numero: order.numero,
        status: order.status,
        dataAbertura: order.dataAbertura,
        clienteNomeSnapshot: order.clienteNomeSnapshot,
        clienteTelefoneSnapshot: order.clienteTelefoneSnapshot,
        enderecoEntrega: order.enderecoEntrega
          ? {
              logradouro: order.enderecoEntrega.logradouro,
              numero: order.enderecoEntrega.numero,
              complemento: order.enderecoEntrega.complemento,
              bairro: order.enderecoEntrega.bairro,
              referencia: order.enderecoEntrega.referencia,
            }
          : undefined,
        totalLiquido: order.totalLiquido,
      }));
  },
});

export const resumoDashboard = query({
  args: {
    ...legacyScope,
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const inicioDia = new Date();
    inicioDia.setUTCHours(0, 0, 0, 0);
    const statusAndamento = [
      "enviado_producao",
      "em_producao",
      "pronto",
      "saiu_para_entrega",
    ] as const;
    const andamentoLists = await Promise.all(
      statusAndamento.map((s) =>
        ctx.db
          .query("pedidos")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", args.unit).eq("status", s),
          )
          .take(200),
      ),
    );
    const emAndamento = andamentoLists.flat().length;
    const prontos = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "pronto"),
      )
      .take(200);
    const prontoDelivery = prontos.filter(
      (p) => p.modalidadeAtendimento === "delivery",
    ).length;
    const saiuList = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "saiu_para_entrega"),
      )
      .take(200);
    const saiuParaEntrega = saiuList.length;
    const entreguesHoje = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_data", (q) =>
        q.eq("unit", args.unit).gte("dataAbertura", inicioDia.toISOString()),
      )
      .filter((q) => q.eq(q.field("status"), "entregue"))
      .take(200);
    return {
      emAndamento,
      prontoDelivery,
      saiuParaEntrega,
      entreguesHoje: entreguesHoje.length,
    };
  },
});
