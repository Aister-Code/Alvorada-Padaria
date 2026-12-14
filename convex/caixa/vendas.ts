import { dispatchKey } from "../operations/dispatchContracts";
import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { assertDrawerAvailable } from "../operations/cashShiftLedger";
import { postLegacySaleAccounting } from "../operations/accountingHelpers";
import { recordSaleConfirmation } from "../operations/saleConfirmation";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";

const cashScope = { credential: v.string(), unit: v.string() };
type CashScope = { credential: string; unit: string };

async function authorizeCash(ctx: QueryCtx | MutationCtx, args: CashScope) {
  if (!/^[a-f0-9]{64}$/.test(args.credential))
    throw new ConvexError("client_unauthenticated");
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !hasOperationalRole(session.operator, ["gerente", "caixa"], args.unit) ||
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}

async function gerarNumeroVenda(
  ctx: QueryCtx | MutationCtx,
  unit: string,
): Promise<string> {
  const ultima = await ctx.db
    .query("vendas")
    .withIndex("by_unit_data", (q) => q.eq("unit", unit))
    .order("desc")
    .first();
  const proximo = ultima ? parseInt(ultima.numero, 10) + 1 : 1;
  return String(proximo).padStart(6, "0");
}

export const fecharVenda = mutation({
  args: {
    ...cashScope,
    pedidoId: v.id("pedidos"),
    formaPagamento: v.string(),
    desconto: v.optional(v.number()),
    troco: v.optional(v.number()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ vendaId: Id<"vendas">; numero: string }> => {
    const operator = await authorizeCash(ctx, args);
    const pedido = await ctx.db.get(args.pedidoId);
    if (!pedido)
      throw new ConvexError({
        message: "Pedido não encontrado",
        code: "NOT_FOUND",
      });
    if (pedido.unit !== args.unit) throw new ConvexError("client_forbidden");
    await assertDrawerAvailable(ctx, args.unit);
    const financial = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q
          .eq("unit", args.unit)
          .eq(
            "orderKey",
            dispatchKey({ kind: "presencial", pedidoId: pedido._id }),
          ),
      )
      .unique();
    if (financial?.receipt) throw new ConvexError("finance_managed_payment");
    if (pedido.unit === "matriz" && pedido.presencialComandaId)
      throw new ConvexError("finance_managed_comanda");
    if (pedido.status !== "entregue") {
      throw new ConvexError({
        message: `Pedido no status "${pedido.status}" não pode ser fechado pelo Caixa. Esperado: "entregue".`,
        code: "BAD_REQUEST",
      });
    }
    const vendaExistente = await ctx.db
      .query("vendas")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .first();
    if (vendaExistente) {
      throw new ConvexError({
        message: "Este pedido já possui uma venda registrada",
        code: "CONFLICT",
      });
    }
    const operadorNome = operator.name;
    const agora = new Date().toISOString();
    const numero = await gerarNumeroVenda(ctx, pedido.unit);
    const desconto = args.desconto ?? 0;
    const totalLiquido = Math.max(0, pedido.totalBruto - desconto);
    const vendaId = await ctx.db.insert("vendas", {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      numero,
      status: "paga",
      statusEntidade: "ativo",
      totalBruto: pedido.totalBruto,
      desconto,
      totalLiquido,
      formaPagamento: args.formaPagamento,
      troco: args.troco,
      operadorCaixaId: operator._id,
      operadorCaixaNomeSnapshot: operadorNome,
      dataVenda: agora,
    });
    await ctx.db.patch(args.pedidoId, {
      status: "pago",
      formaPagamento: args.formaPagamento,
      troco: args.troco,
      desconto,
      totalLiquido,
      operadorFechamentoId: operator._id,
      operadorFechamentoNomeSnapshot: operadorNome,
      dataFechamento: agora,
    });
    await ctx.db.insert("eventosPedido", {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "venda_fechada",
      categoria: "financeiro",
      operadorId: operator._id,
      operadorNomeSnapshot: operadorNome,
      payload: JSON.stringify({
        vendaId,
        vendaNumero: numero,
        formaPagamento: args.formaPagamento,
        totalBruto: pedido.totalBruto,
        desconto,
        totalLiquido,
        troco: args.troco,
      }),
      timestamp: agora,
    });
    await postLegacySaleAccounting(ctx, vendaId);
    await recordSaleConfirmation(ctx, {
      unit: args.unit, pedidoId: args.pedidoId, vendaId, at: Date.parse(agora),
    });
    return { vendaId, numero };
  },
});

export const listarPedidosParaPagamento = query({
  args: { ...cashScope, search: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await authorizeCash(ctx, args);
    const source = ctx.db
      .query("pedidos")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "entregue"),
      )
      .order("asc");
    const data = args.search?.trim()
      ? await source.collect()
      : await source.take(100);
    const rows = [];
    for (const pedido of data)
      if (
        await orderMatchesSearch(
          ctx,
          args.unit,
          { kind: "presencial", pedidoId: pedido._id },
          args.search,
        )
      )
        rows.push(pedido);
    return Promise.all(
      rows
        .filter(
          (pedido) => pedido.unit !== "matriz" || !pedido.presencialComandaId,
        )
        .slice(0, 100)
        .map(async (pedido) => ({
          _id: pedido._id,
          numero: pedido.numero,
          modalidadeAtendimento: pedido.modalidadeAtendimento,
          canalOrigem: pedido.canalOrigem,
          dataAbertura: pedido.dataAbertura,
          totalBruto: pedido.totalBruto,
          ...(await operationalCardProjection(ctx, args.unit, {
            kind: "presencial",
            pedidoId: pedido._id,
          })),
        })),
    );
  },
});

export const listarVendasDoDia = query({
  args: cashScope,
  handler: async (ctx, args) => {
    await authorizeCash(ctx, args);
    const inicioDia = new Date();
    inicioDia.setUTCHours(0, 0, 0, 0);
    const fimDia = new Date();
    fimDia.setUTCHours(23, 59, 59, 999);
    const vendas = await ctx.db
      .query("vendas")
      .withIndex("by_unit_data", (q) =>
        q
          .eq("unit", args.unit)
          .gte("dataVenda", inicioDia.toISOString())
          .lte("dataVenda", fimDia.toISOString()),
      )
      .order("desc")
      .take(200);
    return vendas.map((venda) => ({ totalLiquido: venda.totalLiquido }));
  },
});
