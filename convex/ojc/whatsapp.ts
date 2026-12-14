import {
  access,
  writeAccess,
  scopeArgs,
  scoped,
  conversation,
  readableConversation,
  filterReadable,
  conversationSummary,
  deny,
  reception,
} from "./access";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, mutation, query } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { activeWhatsAppFlow } from "../business/receivingSetup";

type ConversaStatus =
  | "nova"
  | "em_atendimento"
  | "aguardando_cliente"
  | "convertida_pedido"
  | "encerrada";
const openConversationStatuses: ConversaStatus[] = [
  "nova",
  "em_atendimento",
  "aguardando_cliente",
  "convertida_pedido",
];

function normalizarTelefone(telefone: string): string {
  return telefone.replace(/\D/g, "");
}

async function buscarClientePorTelefone(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  telefone: string,
  fromMeta = false,
) {
  const telefoneNormalizado = normalizarTelefone(telefone);
  const clienteNormalizado = await ctx.db
    .query("clientes")
    .withIndex("by_unit_telefone_normalizado", (q) =>
      q.eq("unit", unit).eq("telefoneNormalizado", telefoneNormalizado),
    )
    .first();

  if (clienteNormalizado) return clienteNormalizado;
  if (fromMeta && /^55\d{10,11}$/.test(telefoneNormalizado)) {
    const local = await ctx.db.query("clientes")
      .withIndex("by_unit_telefone_normalizado", (q) =>
        q.eq("unit", unit).eq("telefoneNormalizado", telefoneNormalizado.slice(2)))
      .first();
    if (local) return local;
  }

  return await ctx.db
    .query("clientes")
    .withIndex("by_unit_telefone", (q) =>
      q.eq("unit", unit).eq("telefone", telefone),
    )
    .first();
}

async function getConversaAtivaPorChat(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  whatsappChatId: string,
) {
  return await ctx.db
    .query("conversasWhatsApp")
    .withIndex("by_chat", (q) => q.eq("whatsappChatId", whatsappChatId))
    .filter((q) =>
      q.and(q.eq(q.field("unit"), unit), q.neq(q.field("status"), "encerrada")),
    )
    .first();
}

export const receberMensagemWhatsApp = internalMutation({
  args: {
    unit: v.string(),
    whatsappChatId: v.string(),
    clienteTelefoneSnapshot: v.string(),
    clienteNomeSnapshot: v.optional(v.string()),
    whatsappMessageId: v.optional(v.string()),
    tipo: v.optional(
      v.union(
        v.literal("texto"),
        v.literal("imagem"),
        v.literal("audio"),
        v.literal("documento"),
      ),
    ),
    texto: v.optional(v.string()),
    mediaUrl: v.optional(v.string()),
    payload: v.optional(v.string()),
    timestamp: v.optional(v.string()),
    fromMeta: v.optional(v.literal(true)),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    conversaId: Id<"conversasWhatsApp">;
    mensagemId: Id<"mensagensWhatsApp">;
  } | null> => {
    if (!args.unit || args.unit === "*") deny();
    if (args.fromMeta && !await activeWhatsAppFlow(ctx, args.unit)) return null;
    if (args.whatsappMessageId) {
      const existente = await ctx.db
        .query("mensagensWhatsApp")
        .withIndex("by_whatsapp_message", (q) =>
          q.eq("whatsappMessageId", args.whatsappMessageId),
        )
        .filter((q) => q.eq(q.field("unit"), args.unit))
        .first();
      if (existente)
        return { conversaId: existente.conversaId, mensagemId: existente._id };
    }

    const agora = args.timestamp ?? new Date().toISOString();
    const telefoneNormalizado = normalizarTelefone(
      args.clienteTelefoneSnapshot,
    );
    const cliente = await buscarClientePorTelefone(
      ctx,
      args.unit,
      args.clienteTelefoneSnapshot,
      args.fromMeta,
    );
    const conversaExistente = await getConversaAtivaPorChat(
      ctx,
      args.unit,
      args.whatsappChatId,
    );

    let conversaId: Id<"conversasWhatsApp">;
    if (conversaExistente) {
      conversaId = conversaExistente._id;
      const latest = !args.fromMeta || agora >= (conversaExistente.ultimaMensagemEm ?? "");
      await ctx.db.patch(conversaId, {
        ...(args.fromMeta ? { whatsappProvider: "meta" as const } : {}),
        clienteId: conversaExistente.clienteId ?? cliente?._id,
        clienteNomeSnapshot:
          conversaExistente.clienteNomeSnapshot ??
          args.clienteNomeSnapshot ??
          cliente?.nome,
        clienteTelefoneSnapshot: args.clienteTelefoneSnapshot,
        telefoneNormalizado,
        status:
          conversaExistente.status === "encerrada"
            ? "nova"
            : conversaExistente.status,
        ...(latest ? { ultimoTextoSnapshot: args.texto, ultimaMensagemEm: agora } : {}),
        naoLidas: conversaExistente.naoLidas + 1,
        dataAtualizacao: latest ? agora : conversaExistente.dataAtualizacao,
      });
    } else {
      conversaId = await ctx.db.insert("conversasWhatsApp", {
        unit: args.unit,
        clienteId: cliente?._id,
        clienteNomeSnapshot: args.clienteNomeSnapshot ?? cliente?.nome,
        clienteTelefoneSnapshot: args.clienteTelefoneSnapshot,
        telefoneNormalizado,
        whatsappChatId: args.whatsappChatId,
        ...(args.fromMeta ? { whatsappProvider: "meta" as const } : {}),
        canalOrigem: "whatsapp",
        status: "nova",
        prioridade: "info",
        ultimoTextoSnapshot: args.texto,
        ultimaMensagemEm: agora,
        naoLidas: 1,
        dataCriacao: agora,
        dataAtualizacao: agora,
      });
    }

    const mensagemId = await ctx.db.insert("mensagensWhatsApp", {
      conversaId,
      unit: args.unit,
      whatsappMessageId: args.whatsappMessageId,
      direcao: "entrada",
      tipo: args.tipo ?? "texto",
      texto: args.texto,
      mediaUrl: args.mediaUrl,
      payload: args.payload,
      status: "recebida",
      timestamp: agora,
    });

    return { conversaId, mensagemId };
  },
});

export const enviarMensagemWhatsApp = mutation({
  args: {
    ...scopeArgs,
    conversaId: v.id("conversasWhatsApp"),
    operadorId: v.optional(v.id("operators")),
    whatsappMessageId: v.optional(v.string()),
    tipo: v.optional(
      v.union(
        v.literal("texto"),
        v.literal("imagem"),
        v.literal("audio"),
        v.literal("documento"),
      ),
    ),
    texto: v.optional(v.string()),
    mediaUrl: v.optional(v.string()),
    payload: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"mensagensWhatsApp">> => {
    const actor = await writeAccess(ctx, args, args.operadorId);
    const conversa = await conversation(ctx, args, actor, true);
    if (conversa.status === "encerrada") {
      throw new ConvexError({
        message: "Conversa encerrada",
        code: "BAD_REQUEST",
      });
    }

    const operadorNome = actor.name;
    const agora = new Date().toISOString();
    const mensagemId = await ctx.db.insert("mensagensWhatsApp", {
      conversaId: args.conversaId,
      unit: conversa.unit,
      whatsappMessageId: args.whatsappMessageId,
      direcao: "saida",
      tipo: args.tipo ?? "texto",
      texto: args.texto,
      mediaUrl: args.mediaUrl,
      payload: args.payload,
      status: "enviada",
      operadorId: actor._id,
      operadorNomeSnapshot: operadorNome,
      timestamp: agora,
    });

    await ctx.db.patch(args.conversaId, {
      operadorResponsavelId: conversa.operadorResponsavelId ?? actor._id,
      operadorResponsavelNomeSnapshot:
        conversa.operadorResponsavelNomeSnapshot ?? operadorNome,
      status: conversa.status === "nova" ? "em_atendimento" : conversa.status,
      ultimoTextoSnapshot: args.texto,
      ultimaMensagemEm: agora,
      dataAtualizacao: agora,
    });

    return mensagemId;
  },
});

export const assumirConversa = mutation({
  args: {
    ...scopeArgs,
    conversaId: v.id("conversasWhatsApp"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args): Promise<void> => {
    const actor = await writeAccess(ctx, args, args.operadorId);
    const conversa = await conversation(ctx, args, actor, true);
    if (conversa.status === "encerrada") {
      throw new ConvexError({
        message: "Conversa encerrada",
        code: "BAD_REQUEST",
      });
    }

    const operadorNome = actor.name;
    await ctx.db.patch(args.conversaId, {
      operadorResponsavelId: actor._id,
      operadorResponsavelNomeSnapshot: operadorNome,
      status: "em_atendimento",
      dataAtualizacao: new Date().toISOString(),
    });
  },
});

export const marcarConversaLida = mutation({
  args: { ...scopeArgs, conversaId: v.id("conversasWhatsApp") },
  handler: async (ctx, args): Promise<void> => {
    const actor = await writeAccess(ctx, args, undefined);
    await conversation(ctx, args, actor, true);
    await ctx.db.patch(args.conversaId, {
      naoLidas: 0,
      dataAtualizacao: new Date().toISOString(),
    });
  },
});

export const vincularPedido = mutation({
  args: {
    ...scopeArgs,
    conversaId: v.id("conversasWhatsApp"),
    pedidoId: v.id("pedidos"),
  },
  handler: async (ctx, args): Promise<void> => {
    const actor = await writeAccess(ctx, args, undefined);
    const conversa = await conversation(ctx, args, actor, true);
    const pedido = await scoped(ctx, args.unit, args.pedidoId);
    if (
      (conversa.pedidoId && conversa.pedidoId !== pedido._id) ||
      (pedido.conversaWhatsAppId && pedido.conversaWhatsAppId !== conversa._id)
    )
      deny();
    if (conversa.unit !== pedido.unit) {
      throw new ConvexError({
        message: "Conversa e pedido pertencem a unidades diferentes",
        code: "BAD_REQUEST",
      });
    }

    const agora = new Date().toISOString();
    await ctx.db.patch(args.conversaId, {
      pedidoId: args.pedidoId,
      status: "convertida_pedido",
      dataAtualizacao: agora,
    });
    await ctx.db.patch(args.pedidoId, { conversaWhatsAppId: args.conversaId });
  },
});

export const encerrarConversa = mutation({
  args: { ...scopeArgs, conversaId: v.id("conversasWhatsApp") },
  handler: async (ctx, args): Promise<void> => {
    const actor = await writeAccess(ctx, args, undefined);
    await conversation(ctx, args, actor, true);
    const agora = new Date().toISOString();
    await ctx.db.patch(args.conversaId, {
      status: "encerrada",
      dataAtualizacao: agora,
      dataEncerramento: agora,
    });
  },
});

export const listarConversasAbertas = query({
  args: { ...scopeArgs },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    const resultados = await Promise.all(
      openConversationStatuses.map((status) =>
        ctx.db
          .query("conversasWhatsApp")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", args.unit).eq("status", status),
          )
          .take(100),
      ),
    );
    return (
      await filterReadable(resultados.flat(), (row) =>
        readableConversation(ctx, actor, row),
      )
    )
      .map(conversationSummary)
      .sort((a, b) =>
        (b.ultimaMensagemEm ?? b.dataAtualizacao).localeCompare(
          a.ultimaMensagemEm ?? a.dataAtualizacao,
        ),
      );
  },
});

export const getConversa = query({
  args: { ...scopeArgs, conversaId: v.id("conversasWhatsApp") },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    return conversationSummary(await conversation(ctx, args, actor));
  },
});

export const metaInbox = query({
  args: { ...scopeArgs, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    if (!reception(actor, args.unit)) deny();
    const page = await ctx.db.query("conversasWhatsApp")
      .withIndex("by_unit_provider_time", (q) => q.eq("unit", args.unit).eq("whatsappProvider", "meta"))
      .filter((q) => q.neq(q.field("status"), "encerrada"))
      .order("desc").paginate(args.paginationOpts);
    return { ...page, page: page.page.map(conversationSummary) };
  },
});

export const metaUnread = query({
  args: scopeArgs,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    if (!reception(actor, args.unit)) deny();
    const limit = 100;
    const unread = await Promise.all(openConversationStatuses.map((status) =>
      ctx.db.query("conversasWhatsApp")
        .withIndex("by_unit_provider_status_unread", (q) =>
          q.eq("unit", args.unit).eq("whatsappProvider", "meta")
            .eq("status", status).gt("naoLidas", 0),
        )
        .take(limit),
    ));
    return Math.min(limit, unread.flat().reduce((sum, row) => sum + row.naoLidas, 0));
  },
});

export const metaMessages = query({
  args: { ...scopeArgs, conversaId: v.id("conversasWhatsApp"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    if (!reception(actor, args.unit)) deny();
    const row = await conversation(ctx, args, actor);
    if (row.whatsappProvider !== "meta") deny();
    const page = await ctx.db.query("mensagensWhatsApp")
      .withIndex("by_conversa", (q) => q.eq("conversaId", args.conversaId))
      .order("desc").paginate(args.paginationOpts);
    if (page.page.some((message) => message.unit !== args.unit)) deny();
    return { ...page, page: page.page.map(({
      _id, conversaId, direcao, tipo, texto, status, operadorNomeSnapshot, timestamp,
    }) => ({ _id, conversaId, direcao, tipo, texto, status, operadorNomeSnapshot, timestamp })) };
  },
});

export const listarMensagens = query({
  args: { ...scopeArgs, conversaId: v.id("conversasWhatsApp") },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    await conversation(ctx, args, actor);
    const rows = await ctx.db
      .query("mensagensWhatsApp")
      .withIndex("by_conversa", (q) => q.eq("conversaId", args.conversaId))
      .order("asc")
      .collect();
    if (rows.some((row) => row.unit !== args.unit)) deny();
    return rows.map(
      ({
        _id,
        conversaId,
        direcao,
        tipo,
        texto,
        status,
        operadorNomeSnapshot,
        timestamp,
      }) => ({
        _id,
        conversaId,
        direcao,
        tipo,
        texto,
        status,
        operadorNomeSnapshot,
        timestamp,
      }),
    );
  },
});

export const buscarConversaPorTelefone = query({
  args: { ...scopeArgs, telefone: v.string() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    const telefoneNormalizado = normalizarTelefone(args.telefone);
    const rows = await ctx.db
      .query("conversasWhatsApp")
      .withIndex("by_unit_telefone", (q) =>
        q.eq("unit", args.unit).eq("telefoneNormalizado", telefoneNormalizado),
      )
      .order("desc")
      .take(20);
    return (
      await filterReadable(rows, (row) => readableConversation(ctx, actor, row))
    ).map(conversationSummary);
  },
});

export const getConversaPorPedido = query({
  args: { ...scopeArgs, pedidoId: v.id("pedidos") },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    await scoped(ctx, args.unit, args.pedidoId);
    const rows = await ctx.db
      .query("conversasWhatsApp")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .first();
    if (!rows) return null;
    if (
      rows.unit !== args.unit ||
      !(await readableConversation(ctx, actor, rows))
    )
      deny();
    return conversationSummary(rows);
  },
});
