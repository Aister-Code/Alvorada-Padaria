import {
  access,
  scopeArgs,
  scoped,
  origin,
  visibleTransfer,
  sourceRecord,
  validTransfer,
  filterReadable,
  deny,
} from "./access";
import { operationalRoles } from "../auth/rolePermissions";
import { isManagerRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";

async function getOperadorAtivo(ctx: MutationCtx, operadorId: Id<"operators">) {
  const operador = await ctx.db.get(operadorId);
  if (!operador)
    throw new ConvexError({
      message: "Operador não encontrado",
      code: "NOT_FOUND",
    });
  if (!operador.active)
    throw new ConvexError({ message: "Operador inativo", code: "FORBIDDEN" });
  return operador;
}

export const criarTransferencia = mutation({
  args: {
    ...scopeArgs,

    origemTipo: v.string(),
    origemId: v.string(),
    deOperadorId: v.optional(v.id("operators")),
    paraPerfil: v.string(),
    paraOperadorId: v.optional(v.id("operators")),
    motivo: v.string(),
    acaoEsperada: v.string(),
    contexto: v.string(),
    prioridade: v.union(
      v.literal("info"),
      v.literal("attention"),
      v.literal("important"),
      v.literal("critical"),
    ),
  },
  handler: async (ctx, args): Promise<Id<"transferenciasTrabalho">> => {
    const operadorOrigem = await access(ctx, args, args.deOperadorId, true);
    await origin(ctx, args, operadorOrigem);
    if (!(operationalRoles as readonly string[]).includes(args.paraPerfil))
      deny();

    if (args.paraOperadorId) {
      const operadorDestino = await getOperadorAtivo(ctx, args.paraOperadorId);
      if (
        (!operadorDestino.units.includes(args.unit) &&
          !operadorDestino.units.includes("*")) ||
        operadorDestino.role !== args.paraPerfil
      ) {
        throw new ConvexError({
          message: "Operador destino não pertence ao perfil informado",
          code: "BAD_REQUEST",
        });
      }
    }

    return await ctx.db.insert("transferenciasTrabalho", {
      unit: args.unit,
      origemTipo: args.origemTipo,
      origemId: args.origemId,
      dePerfil: operadorOrigem.role,
      deOperadorId: operadorOrigem._id,
      paraPerfil: args.paraPerfil,
      paraOperadorId: args.paraOperadorId,
      motivo: args.motivo,
      acaoEsperada: args.acaoEsperada,
      contexto: args.contexto,
      prioridade: args.prioridade,
      status: "pendente",
      criadaEm: new Date().toISOString(),
    });
  },
});

export const aceitarTransferencia = mutation({
  args: {
    ...scopeArgs,
    transferenciaId: v.id("transferenciasTrabalho"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args): Promise<void> => {
    const operador = await access(ctx, args, args.operadorId, true);
    const transferencia = await scoped(ctx, args.unit, args.transferenciaId);
    await sourceRecord(ctx, transferencia);
    if (transferencia.status !== "pendente") {
      throw new ConvexError({
        message: "Transferência não está pendente",
        code: "BAD_REQUEST",
      });
    }

    if (
      transferencia.paraOperadorId &&
      transferencia.paraOperadorId !== operador._id
    ) {
      throw new ConvexError({
        message: "Transferência direcionada a outro operador",
        code: "FORBIDDEN",
      });
    }
    if (
      operador.role !== transferencia.paraPerfil &&
      !isManagerRole(operador.role)
    ) {
      throw new ConvexError({
        message: "Operador não pertence ao perfil destino",
        code: "FORBIDDEN",
      });
    }

    await ctx.db.patch(args.transferenciaId, {
      paraOperadorId: operador._id,
      status: "aceita",
      aceitaEm: new Date().toISOString(),
    });
  },
});

export const concluirTransferencia = mutation({
  args: {
    ...scopeArgs,
    transferenciaId: v.id("transferenciasTrabalho"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args): Promise<void> => {
    const operador = await access(ctx, args, args.operadorId, true);
    const transferencia = await scoped(ctx, args.unit, args.transferenciaId);
    await sourceRecord(ctx, transferencia);
    if (transferencia.status !== "aceita") {
      throw new ConvexError({
        message: "Transferência precisa estar aceita",
        code: "BAD_REQUEST",
      });
    }
    if (transferencia.paraOperadorId !== operador._id) {
      throw new ConvexError({
        message: "Apenas o responsável destino pode concluir",
        code: "FORBIDDEN",
      });
    }
    if (transferencia.paraPerfil !== operador.role && !isManagerRole(operador.role)) deny();

    await ctx.db.patch(args.transferenciaId, {
      status: "concluida",
      concluidaEm: new Date().toISOString(),
    });
  },
});

export const cancelarTransferencia = mutation({
  args: {
    ...scopeArgs,
    transferenciaId: v.id("transferenciasTrabalho"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args): Promise<void> => {
    const operador = await access(ctx, args, args.operadorId, true);
    const transferencia = await scoped(ctx, args.unit, args.transferenciaId);
    await sourceRecord(ctx, transferencia);
    if (
      transferencia.status === "concluida" ||
      transferencia.status === "cancelada"
    ) {
      throw new ConvexError({
        message: "Transferência já finalizada",
        code: "BAD_REQUEST",
      });
    }

    const podeCancelar =
      transferencia.deOperadorId === operador._id ||
      transferencia.paraOperadorId === operador._id ||
      isManagerRole(operador.role);

    if (!podeCancelar) {
      throw new ConvexError({
        message: "Operador sem permissão para cancelar",
        code: "FORBIDDEN",
      });
    }

    await ctx.db.patch(args.transferenciaId, {
      status: "cancelada",
      concluidaEm: new Date().toISOString(),
    });
  },
});

export const listarPendentesPorPerfil = query({
  args: { ...scopeArgs, perfil: v.string() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, undefined, true);
    if (args.perfil !== actor.role && !isManagerRole(actor.role)) deny();
    const rows = await ctx.db
      .query("transferenciasTrabalho")
      .withIndex("by_destino_perfil_status", (q) =>
        q
          .eq("unit", args.unit)
          .eq("paraPerfil", args.perfil)
          .eq("status", "pendente"),
      )
      .order("desc")
      .collect();
    return filterReadable(
      rows.filter(
        (row) =>
          isManagerRole(actor.role) ||
          !row.paraOperadorId ||
          row.paraOperadorId === actor._id,
      ),
      (row) => validTransfer(ctx, row),
    );
  },
});

export const listarMinhasTransferencias = query({
  args: { ...scopeArgs, operadorId: v.optional(v.id("operators")) },
  handler: async (ctx, args) => {
    const operador = await access(ctx, args, args.operadorId, true);
    const recebidas = await ctx.db
      .query("transferenciasTrabalho")
      .withIndex("by_destino_operador_status", (q) =>
        q.eq("paraOperadorId", operador._id).eq("status", "aceita"),
      )
      .collect();
    const enviadas = await ctx.db
      .query("transferenciasTrabalho")
      .withIndex("by_de_operador", (q) => q.eq("deOperadorId", operador._id))
      .take(100);

    const result = [
      ...new Map(
        [...recebidas, ...enviadas]
          .filter(
            (row) => row.unit === args.unit && visibleTransfer(operador, row),
          )
          .map((row) => [row._id, row]),
      ).values(),
    ].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
    return filterReadable(result, (row) => validTransfer(ctx, row));
  },
});

export const listarPorOrigem = query({
  args: { ...scopeArgs, origemTipo: v.string(), origemId: v.string() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, undefined, true);
    await origin(ctx, args, actor);
    const rows = await ctx.db
      .query("transferenciasTrabalho")
      .withIndex("by_origem", (q) =>
        q.eq("origemTipo", args.origemTipo).eq("origemId", args.origemId),
      )
      .order("desc")
      .collect();
    return filterReadable(
      rows.filter(
        (row) => row.unit === args.unit && visibleTransfer(actor, row),
      ),
      (row) => validTransfer(ctx, row),
    );
  },
});
