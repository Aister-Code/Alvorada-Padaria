import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  hasOperationalRole,
  isManagerRole,
  operationalRoles,
} from "../auth/rolePermissions";

type Ctx = QueryCtx | MutationCtx;
export type Scope = { credential: string; unit: string };
export const scopeArgs = { credential: v.string(), unit: v.string() };
export const deny = () => {
  throw new ConvexError("client_forbidden");
};
export function reception(actor: Doc<"operators">, unit = "matriz") {
  return hasOperationalRole(actor, ["gerente", "atendente"], unit);
}
export async function access(
  ctx: Ctx,
  args: Scope,
  claimed?: Id<"operators">,
  transfer = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(
      session.operator,
      transfer ? operationalRoles : ["gerente", "atendente", "caixa"], args.unit,
    ) ||
    (claimed !== undefined && claimed !== session.operator._id)
  )
    deny();
  return session.operator;
}
export async function writeAccess(
  ctx: Ctx,
  args: Scope,
  claimed?: Id<"operators">,
) {
  const actor = await access(ctx, args, claimed);
  if (!reception(actor, args.unit)) deny();
  return actor;
}
export async function scoped<
  T extends
    | "conversasWhatsApp"
    | "sessoesCatalogo"
    | "pedidos"
    | "clientes"
    | "transferenciasTrabalho",
>(ctx: Ctx, unit: string, id: Id<T>): Promise<Doc<T>> {
  const row = await ctx.db.get(id);
  if (!row || row.unit !== unit) deny();
  return row!;
}
export function visibleTransfer(
  actor: Doc<"operators">,
  row: Doc<"transferenciasTrabalho">,
) {
  return (
    isManagerRole(actor.role) ||
    row.deOperadorId === actor._id ||
    (row.paraPerfil === actor.role &&
      (row.paraOperadorId === actor._id ||
        (!row.paraOperadorId && row.status === "pendente")))
  );
}
async function assignedContext(
  ctx: Ctx,
  actor: Doc<"operators">,
  unit: string,
  type: string,
  id: string,
) {
  const rows = await ctx.db
    .query("transferenciasTrabalho")
    .withIndex("by_origem", (q) => q.eq("origemTipo", type).eq("origemId", id))
    .collect();
  return rows.some(
    (row) =>
      row.unit === unit &&
      row.status === "aceita" &&
      row.paraPerfil === actor.role &&
      row.paraOperadorId === actor._id,
  );
}
export async function readableConversation(
  ctx: Ctx,
  actor: Doc<"operators">,
  row: Doc<"conversasWhatsApp">,
) {
  return (
    reception(actor) ||
    row.operadorResponsavelId === actor._id ||
    (await assignedContext(ctx, actor, row.unit, "conversa", row._id))
  );
}
export async function conversation(
  ctx: Ctx,
  args: Scope & { conversaId: Id<"conversasWhatsApp"> },
  actor: Doc<"operators">,
  write = false,
) {
  const row = await scoped(ctx, args.unit, args.conversaId);
  if (!(await readableConversation(ctx, actor, row))) deny();
  if (
    write &&
    row.operadorResponsavelId &&
    row.operadorResponsavelId !== actor._id &&
    !isManagerRole(actor.role)
  )
    deny();
  return row;
}
export async function readableSession(
  ctx: Ctx,
  actor: Doc<"operators">,
  row: Doc<"sessoesCatalogo">,
) {
  if (
    reception(actor) ||
    row.responsavelAtualId === actor._id ||
    (await assignedContext(ctx, actor, row.unit, "sessao_catalogo", row._id))
  )
    return true;
  if (!row.conversaWhatsAppId) return false;
  const linked = await ctx.db.get(row.conversaWhatsAppId);
  return Boolean(
    linked &&
    linked.unit === row.unit &&
    (await readableConversation(ctx, actor, linked)),
  );
}
export async function catalogSession(
  ctx: Ctx,
  args: Scope & { sessaoId: Id<"sessoesCatalogo"> },
  actor: Doc<"operators">,
  write = false,
) {
  const row = await scoped(ctx, args.unit, args.sessaoId);
  if (!(await readableSession(ctx, actor, row))) deny();
  if (
    write &&
    row.responsavelAtualId &&
    row.responsavelAtualId !== actor._id &&
    !isManagerRole(actor.role)
  )
    deny();
  return row;
}
export async function filterReadable<T>(
  rows: T[],
  predicate: (row: T) => Promise<boolean>,
) {
  const allowed = await Promise.all(rows.map(predicate));
  return rows.filter((_, index) => allowed[index]);
}
export function conversationSummary(row: Doc<"conversasWhatsApp">) {
  const {
    _id,
    unit,
    clienteId,
    clienteNomeSnapshot,
    clienteTelefoneSnapshot,
    telefoneNormalizado,
    status,
    prioridade,
    operadorResponsavelId,
    operadorResponsavelNomeSnapshot,
    pedidoId,
    ultimoTextoSnapshot,
    ultimaMensagemEm,
    naoLidas,
    dataCriacao,
    dataAtualizacao,
  } = row;
  return {
    _id,
    unit,
    clienteId,
    clienteNomeSnapshot,
    clienteTelefoneSnapshot,
    telefoneNormalizado,
    status,
    prioridade,
    operadorResponsavelId,
    operadorResponsavelNomeSnapshot,
    pedidoId,
    ultimoTextoSnapshot,
    ultimaMensagemEm,
    naoLidas,
    dataCriacao,
    dataAtualizacao,
  };
}

function safeItems(raw?: string) {
  if (!raw) return undefined;
  try {
    const data = JSON.parse(raw) as {
      itens?: Array<{ nome?: unknown; quantidade?: unknown }>;
    };
    if (!Array.isArray(data.itens)) return undefined;
    return JSON.stringify({
      itens: data.itens.map((item) => ({
        nome: typeof item?.nome === "string" ? item.nome : undefined,
        quantidade:
          typeof item?.quantidade === "number" ? item.quantidade : undefined,
      })),
    });
  } catch {
    return undefined;
  }
}

export function sessionSummary(row: Doc<"sessoesCatalogo">) {
  const {
    _id,
    unit,
    status,
    canalOrigem,
    conversaWhatsAppId,
    pedidoId,
    quantidadeItens,
    valorEstimado,
    responsavelAtualNomeSnapshot,
    ajudaSolicitada,
    atualizadaEm,
    ultimaInteracaoEm,
  } = row;
  return {
    _id,
    unit,
    status,
    canalOrigem,
    conversaWhatsAppId,
    pedidoId,
    itensSnapshot: safeItems(row.itensSnapshot),
    quantidadeItens,
    valorEstimado,
    responsavelAtualNomeSnapshot,
    ajudaSolicitada,
    atualizadaEm,
    ultimaInteracaoEm,
  };
}

// Generic transfers carry briefing only; they do not grant global contact access.
export async function sourceRecord(
  ctx: Ctx,
  args: { unit: string; origemTipo: string; origemId: string },
) {
  const table =
    args.origemTipo === "conversa"
      ? "conversasWhatsApp"
      : args.origemTipo === "sessao_catalogo"
        ? "sessoesCatalogo"
        : args.origemTipo === "pedido"
          ? "pedidos"
          : null;
  if (!table) deny();
  const id = ctx.db.normalizeId(table!, args.origemId);
  if (!id) deny();
  const row = await scoped(ctx, args.unit, id!);
  return row;
}
export async function validTransfer(
  ctx: Ctx,
  row: Doc<"transferenciasTrabalho">,
) {
  try {
    await sourceRecord(ctx, row);
    return true;
  } catch (error) {
    if (error instanceof ConvexError && error.data === "client_forbidden")
      return false;
    throw error;
  }
}
export async function origin(
  ctx: Ctx,
  args: Scope & { origemTipo: string; origemId: string },
  actor: Doc<"operators">,
) {
  const row = await sourceRecord(ctx, args);
  if (reception(actor)) return;
  // A receiving sector may pass on its own accepted context, never another journey.
  if (!(await assignedContext(ctx, actor, args.unit, args.origemTipo, row._id)))
    deny();
}
