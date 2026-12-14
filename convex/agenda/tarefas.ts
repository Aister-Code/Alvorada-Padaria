import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel.d.ts";

const prioridadeValidator = v.union(
  v.literal("info"),
  v.literal("attention"),
  v.literal("important"),
  v.literal("critical"),
);

const statusValidator = v.union(
  v.literal("pendente"),
  v.literal("em_andamento"),
  v.literal("concluida"),
  v.literal("cancelada"),
  v.literal("atrasada"),
);

async function getOperadorPorCodigo(
  ctx: QueryCtx | MutationCtx,
  operatorId: string,
) {
  const operador = await ctx.db
    .query("operators")
    .withIndex("by_operatorId", (q) => q.eq("operatorId", operatorId))
    .unique();

  if (!operador)
    throw new ConvexError({
      message: "Operador não encontrado",
      code: "NOT_FOUND",
    });
  if (!operador.active)
    throw new ConvexError({ message: "Operador inativo", code: "FORBIDDEN" });
  return operador;
}

function assertUnidadePermitida(operador: Doc<"operators">, unit: string) {
  if (operador.units.includes("*") || operador.units.includes(unit)) return;
  throw new ConvexError({
    message: "Operador sem acesso à unidade",
    code: "FORBIDDEN",
  });
}

function podeCriarParaOutro(operador: Doc<"operators">) {
  return hasOperationalRole(operador.role, ["gerente", "admin", "superadmin"]);
}

function normalizarDataReferencia(dataReferencia?: string) {
  return dataReferencia || new Date().toISOString().slice(0, 10);
}

function montarDataHora(dataReferencia: string, horario?: string) {
  if (!horario) return undefined;
  return `${dataReferencia}T${horario}:00`;
}

const scopeArgs = { credential: v.string(), unit: v.string() };
type Scope = { credential: string; unit: string };
async function access(
  ctx: QueryCtx | MutationCtx,
  args: Scope,
  claimed?: string,
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*")) ||
    (claimed !== undefined && claimed !== resolved.operator.operatorId)
  )
    throw new ConvexError("client_forbidden");
  return { ...resolved.operator, sessionRef: resolved.session._id };
}
function readable(actor: Doc<"operators">, task: Doc<"tarefasAgenda">) {
  return (
    podeCriarParaOutro(actor) ||
    task.operadorResponsavelId === actor._id ||
    task.criadoPorOperadorId === actor._id
  );
}
async function scopedTask(
  ctx: QueryCtx | MutationCtx,
  args: Scope & { tarefaId: Id<"tarefasAgenda"> },
  actor: Doc<"operators">,
) {
  const task = await ctx.db.get(args.tarefaId);
  if (!task || task.unit !== args.unit || !readable(actor, task))
    throw new ConvexError("client_forbidden");
  return task;
}
async function replay(
  ctx: MutationCtx,
  actor: Doc<"operators">,
  operationId: string,
  fingerprint: string,
) {
  if (!/^[a-zA-Z0-9-]{10,128}$/.test(operationId))
    throw new ConvexError({
      code: "INVALID_OPERATION",
      message: "Operação inválida.",
    });
  const prior = await ctx.db
    .query("agendaOperations")
    .withIndex("by_actor_operation", (q) =>
      q.eq("actorId", actor._id).eq("operationId", operationId),
    )
    .unique();
  if (prior && prior.fingerprint !== fingerprint)
    throw new ConvexError({
      code: "OPERATION_CONFLICT",
      message: "Operação alterada.",
    });
  return prior;
}
function snapshot(task: Doc<"tarefasAgenda">) {
  const { _creationTime: _ignoredCreation, ...data } = task;
  void _ignoredCreation;
  return JSON.stringify(data);
}
async function record(
  ctx: MutationCtx,
  actor: Doc<"operators"> & { sessionRef: Id<"operatorSessions"> },
  task: Doc<"tarefasAgenda">,
  operationId: string,
  fingerprint: string,
  kind: "created" | "updated" | "completed",
  before?: string,
) {
  await ctx.db.insert("agendaEvents", {
    taskId: task._id,
    unit: task.unit,
    actorId: actor._id,
    actorName: actor.name,
    actorRole: actor.role,
    actorSessionId: actor.sessionRef,
    kind,
    version: task.version ?? 0,
    before,
    after: snapshot(task),
    timestamp: Date.now(),
  });
  await ctx.db.insert("agendaOperations", {
    actorId: actor._id,
    operationId,
    fingerprint,
    taskId: task._id,
  });
}

export const criarTarefaAgenda = mutation({
  args: {
    ...scopeArgs,

    titulo: v.string(),
    descricao: v.optional(v.string()),
    dataReferencia: v.optional(v.string()),
    horario: v.optional(v.string()),
    modoOperacional: v.string(),
    criadoPorOperatorId: v.optional(v.string()),
    operationId: v.string(),
    responsavelOperatorId: v.optional(v.string()),
    prioridade: v.optional(prioridadeValidator),
    alertaAtivo: v.optional(v.boolean()),
    alertaQuando: v.optional(v.string()),
    despertadorAtivo: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<Id<"tarefasAgenda">> => {
    const criador = await access(ctx, args, args.criadoPorOperatorId);
    const titulo = args.titulo.trim();
    if (!titulo) {
      throw new ConvexError({
        message: "Informe o compromisso",
        code: "BAD_REQUEST",
      });
    }

    const responsavelCodigo = args.responsavelOperatorId ?? criador.operatorId;
    const responsavel = await getOperadorPorCodigo(ctx, responsavelCodigo);
    assertUnidadePermitida(responsavel, args.unit);

    if (
      responsavel.operatorId !== criador.operatorId &&
      !podeCriarParaOutro(criador)
    ) {
      throw new ConvexError({
        message: "Criar agenda para outro colaborador exige autorização",
        code: "FORBIDDEN",
      });
    }

    const agora = new Date().toISOString();
    const dataReferencia = normalizarDataReferencia(args.dataReferencia);

    const fingerprint = JSON.stringify({
      ...args,
      credential: undefined,
      criadoPorOperatorId: undefined,
      operationId: undefined,
      kind: "legacy-created",
    });
    const prior = await replay(ctx, criador, args.operationId, fingerprint);
    if (prior) return prior.taskId;
    const taskId = await ctx.db.insert("tarefasAgenda", {
      unit: args.unit,
      titulo,
      descricao: args.descricao,
      dataReferencia,
      horario: args.horario,
      dataHoraInicio: montarDataHora(dataReferencia, args.horario),
      modoOperacional: args.modoOperacional,
      operadorResponsavelId: responsavel._id,
      operadorResponsavelCodigo: responsavel.operatorId,
      operadorResponsavelNomeSnapshot: responsavel.name,
      criadoPorOperadorId: criador._id,
      criadoPorOperadorCodigo: criador.operatorId,
      criadoPorOperadorNomeSnapshot: criador.name,
      origemTipo: "manual",
      prioridade: args.prioridade ?? "info",
      status: "pendente",
      alertaAtivo: args.alertaAtivo ?? false,
      alertaQuando: args.alertaQuando,
      despertadorAtivo: args.despertadorAtivo ?? false,
      version: 1,
      criadaEm: agora,
      atualizadaEm: agora,
    });
    await record(
      ctx,
      criador,
      (await ctx.db.get(taskId))!,
      args.operationId,
      fingerprint,
      "created",
    );
    return taskId;
  },
});

export const listarTarefasAgenda = query({
  args: {
    ...scopeArgs,

    dataInicio: v.optional(v.string()),
    dataFim: v.optional(v.string()),
    operadorId: v.optional(v.string()),
    modoOperacional: v.optional(v.string()),
    incluirConcluidas: v.optional(v.boolean()),
    limite: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    if (
      args.operadorId &&
      args.operadorId !== actor.operatorId &&
      !podeCriarParaOutro(actor)
    )
      throw new ConvexError("client_forbidden");
    const dataInicio = args.dataInicio ?? new Date().toISOString().slice(0, 10);
    const dataFim = args.dataFim ?? dataInicio;
    const limite = Math.min(50, Math.max(1, Math.floor(args.limite ?? 20)));

    const tarefas = await ctx.db
      .query("tarefasAgenda")
      .withIndex("by_unit_data", (q) =>
        q
          .eq("unit", args.unit)
          .gte("dataReferencia", dataInicio)
          .lte("dataReferencia", dataFim),
      )
      .collect();

    return tarefas
      .filter((tarefa) => {
        if (!readable(actor, tarefa)) return false;
        if (
          !args.incluirConcluidas &&
          (tarefa.status === "concluida" || tarefa.status === "cancelada")
        ) {
          return false;
        }
        if (
          args.operadorId &&
          tarefa.operadorResponsavelCodigo !== args.operadorId
        )
          return false;
        if (
          args.modoOperacional &&
          tarefa.modoOperacional !== args.modoOperacional
        )
          return false;
        return true;
      })
      .sort((a, b) => {
        const horaA = a.horario ?? "99:99";
        const horaB = b.horario ?? "99:99";
        return (
          horaA.localeCompare(horaB) || b.criadaEm.localeCompare(a.criadaEm)
        );
      })
      .slice(0, limite);
  },
});

export const getTarefaAgenda = query({
  args: { ...scopeArgs, tarefaId: v.id("tarefasAgenda") },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    return scopedTask(ctx, args, actor);
  },
});

export const atualizarStatusTarefaAgenda = mutation({
  args: {
    ...scopeArgs,
    tarefaId: v.id("tarefasAgenda"),
    operadorId: v.optional(v.string()),
    operationId: v.string(),
    expectedVersion: v.number(),
    status: statusValidator,
  },
  handler: async (ctx, args): Promise<void> => {
    const operador = await access(ctx, args, args.operadorId);
    const tarefa = await scopedTask(ctx, args, operador);
    const fingerprint = JSON.stringify({
      unit: args.unit,
      taskId: args.tarefaId,
      status: args.status,
      expectedVersion: args.expectedVersion,
      kind: "legacy-status",
    });
    if (await replay(ctx, operador, args.operationId, fingerprint)) return;
    if (
      !Number.isInteger(args.expectedVersion) ||
      (tarefa.version ?? 0) !== args.expectedVersion ||
      tarefa.status === "concluida" ||
      tarefa.status === "cancelada"
    )
      throw new ConvexError({
        code: "VERSION_CONFLICT",
        message: "Compromisso alterado. Revise antes de salvar.",
      });
    const agora = new Date().toISOString();
    await ctx.db.patch(args.tarefaId, {
      status: args.status,
      version: (tarefa.version ?? 0) + 1,
      atualizadaEm: agora,
      concluidaEm: args.status === "concluida" ? agora : tarefa.concluidaEm,
      canceladaEm: args.status === "cancelada" ? agora : tarefa.canceladaEm,
    });
    await record(
      ctx,
      operador,
      (await ctx.db.get(args.tarefaId))!,
      args.operationId,
      fingerprint,
      args.status === "concluida" ? "completed" : "updated",
      snapshot(tarefa),
    );
  },
});
