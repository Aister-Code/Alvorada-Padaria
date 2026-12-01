import { hasOperationalRole } from "../auth/rolePermissions";
import { paginationOptsValidator } from "convex/server";
import { ConvexError, v, type Infer } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import type { StaffAssignmentRef } from "../operations/staffScheduleRules";

const scopeArgs = { credential: v.string(), unit: v.string() };
type AgendaActor = Doc<"operators"> & { sessionRef: Id<"operatorSessions"> };
const input = {
  titulo: v.string(),
  dataReferencia: v.string(),
  horario: v.string(),
  responsavelId: v.id("operators"),
  prioridade: v.union(
    v.literal("info"),
    v.literal("attention"),
    v.literal("critical"),
  ),
};
const canDelegate = (actor: Doc<"operators">) =>
  hasOperationalRole(actor, ["gerente", "admin", "superadmin"]);
const deny = () => {
  throw new ConvexError({ code: "FORBIDDEN", message: "Acesso negado." });
};

async function access(
  ctx: QueryCtx | MutationCtx,
  credential: string,
  unit: string,
) {
  const resolved = await resolveOperatorSession(ctx, credential);
  if (!resolved)
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Não autenticado",
    });
  if (
    !unit ||
    unit === "*" ||
    (!resolved.units.includes(unit) && !resolved.units.includes("*"))
  )
    deny();
  return { ...resolved.operator, sessionRef: resolved.session._id };
}
function date(value: string) {
  const parsed = Date.parse(value + "T12:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(parsed) ||
    new Date(parsed).toISOString().slice(0, 10) !== value
  )
    throw new ConvexError({ code: "INVALID_DATE", message: "Data inválida." });
}
function safeTask(task: Doc<"tarefasAgenda">) {
  return {
    _id: task._id,
    titulo: task.titulo,
    dataReferencia: task.dataReferencia,
    horario: task.horario ?? "",
    prioridade: task.prioridade,
    status: task.status,
    responsavelId: task.operadorResponsavelId,
    responsavelNome: task.operadorResponsavelNomeSnapshot,
    criadoPorNome: task.criadoPorOperadorNomeSnapshot,
    criadaEm: task.criadaEm,
    atualizadaEm: task.atualizadaEm,
    version: task.version ?? 0,
    ...(task.scheduleContext ? { scheduleLinked: true as const } : {}),
  };
}
function snapshot(task: Doc<"tarefasAgenda">) {
  return JSON.stringify(safeTask(task));
}
async function readable(
  ctx: QueryCtx | MutationCtx,
  credential: string,
  unit: string,
  taskId: Id<"tarefasAgenda">,
) {
  const actor = await access(ctx, credential, unit);
  const task = await ctx.db.get(taskId);
  if (
    !task ||
    task.unit !== unit ||
    (!canDelegate(actor) &&
      task.operadorResponsavelId !== actor._id &&
      task.criadoPorOperadorId !== actor._id)
  )
    deny();
  return { actor, task: task! };
}

export const collaborators = query({
  args: scopeArgs,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const rows = canDelegate(actor)
      ? await ctx.db.query("operators").collect()
      : [actor];
    return rows
      .filter(
        (person) =>
          person.active &&
          (person.units.includes(args.unit) || person.units.includes("*")),
      )
      .map((person) => ({
        _id: person._id,
        operatorId: person.operatorId,
        name: person.name,
        role: person.role,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  },
});

export const list = query({
  args: {
    ...scopeArgs,
    from: v.string(),
    to: v.string(),
    scope: v.union(v.literal("own"), v.literal("unit")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    date(args.from);
    date(args.to);
    if (
      args.to < args.from ||
      args.to >
        new Date(Date.parse(args.from + "T12:00:00Z") + 31 * 86400000)
          .toISOString()
          .slice(0, 10)
    )
      throw new ConvexError({
        code: "INVALID_RANGE",
        message: "Período inválido.",
      });
    if (args.scope === "unit" && !canDelegate(actor)) deny();
    const request =
      args.scope === "unit"
        ? ctx.db
            .query("tarefasAgenda")
            .withIndex("by_unit_data", (q) =>
              q
                .eq("unit", args.unit)
                .gte("dataReferencia", args.from)
                .lte("dataReferencia", args.to),
            )
        : ctx.db
            .query("tarefasAgenda")
            .withIndex("by_responsavel_data", (q) =>
              q
                .eq("operadorResponsavelId", actor._id)
                .gte("dataReferencia", args.from)
                .lte("dataReferencia", args.to),
            )
            .filter((q) => q.eq(q.field("unit"), args.unit));
    const result = await request.paginate({
      ...args.paginationOpts,
      numItems: Math.min(50, args.paginationOpts.numItems),
    });
    const canReadAccounts =
      args.unit === "matriz" &&
      hasOperationalRole(actor, ["gerente", "caixa", "atendente"], args.unit);
    const page = await Promise.all(
      result.page.map(async (task) => {
        const item = safeTask(task);
        if (
          !canReadAccounts ||
          task.origemTipo !== "client_collection" ||
          !task.origemId
        )
          return item;
        const clientId = ctx.db.normalizeId(
          "clientRegistrations",
          task.origemId,
        );
        const client = clientId ? await ctx.db.get(clientId) : null;
        return client && client.unit === args.unit && client.kind !== "general"
          ? { ...item, clientCollectionId: client._id }
          : item;
      }),
    );
    return {
      ...result,
      page: page.sort(
        (a, b) =>
          a.dataReferencia.localeCompare(b.dataReferencia) ||
          a.horario.localeCompare(b.horario),
      ),
    };
  },
});

export const history = query({
  args: {
    ...scopeArgs,
    taskId: v.id("tarefasAgenda"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await readable(ctx, args.credential, args.unit, args.taskId);
    const result = await ctx.db
      .query("agendaEvents")
      .withIndex("by_task_version", (q) => q.eq("taskId", args.taskId))
      .order("desc")
      .paginate({
        ...args.paginationOpts,
        numItems: Math.min(20, args.paginationOpts.numItems),
      });
    return {
      ...result,
      page: result.page.map(
        ({ kind, version, actorName, timestamp, before, after }) => ({
          kind,
          version,
          actorName,
          timestamp,
          before,
          after,
        }),
      ),
    };
  },
});

async function owner(
  ctx: MutationCtx,
  actor: Doc<"operators">,
  unit: string,
  id: Id<"operators">,
  previousId?: Id<"operators">,
) {
  if (id !== actor._id && id !== previousId && !canDelegate(actor)) deny();
  const person = await ctx.db.get(id);
  if (
    !person ||
    !person.active ||
    (!person.units.includes(unit) && !person.units.includes("*"))
  )
    deny();
  return person!;
}
function fields(args: {
  titulo: string;
  dataReferencia: string;
  horario: string;
}) {
  const titulo = args.titulo.trim();
  if (!titulo || titulo.length > 300)
    throw new ConvexError({
      code: "INVALID_TITLE",
      message: "Informe o compromisso.",
    });
  date(args.dataReferencia);
  if (args.horario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.horario))
    throw new ConvexError({
      code: "INVALID_TIME",
      message: "Horário inválido.",
    });
  return {
    titulo,
    dataReferencia: args.dataReferencia,
    horario: args.horario || undefined,
    dataHoraInicio: args.horario
      ? `${args.dataReferencia}T${args.horario}:00`
      : undefined,
  };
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
async function record(
  ctx: MutationCtx,
  actor: AgendaActor,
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

const createArgs = { ...scopeArgs, ...input, operationId: v.string() };
const createValidator = v.object(createArgs);
export async function createAgendaTask(
  ctx: MutationCtx,
  args: Infer<typeof createValidator>,
  origin?: { kind: string; id: string; description: string; schedule?: StaffAssignmentRef },
) {
  const actor = await access(ctx, args.credential, args.unit);
  const validated = fields(args);
  const fingerprint = JSON.stringify({
    ...validated,
    unit: args.unit,
    responsavelId: args.responsavelId,
    prioridade: args.prioridade,
    kind: "created",
    ...(origin ? { origin } : {}),
  });
  const prior = await replay(ctx, actor, args.operationId, fingerprint);
  if (prior) return prior.taskId;
  const person = await owner(ctx, actor, args.unit, args.responsavelId);
  const now = new Date().toISOString();
  const taskId = await ctx.db.insert("tarefasAgenda", {
    ...validated,
    unit: args.unit,
    modoOperacional: person.role,
    operadorResponsavelId: person._id,
    operadorResponsavelCodigo: person.operatorId,
    operadorResponsavelNomeSnapshot: person.name,
    criadoPorOperadorId: actor._id,
    criadoPorOperadorCodigo: actor.operatorId,
    criadoPorOperadorNomeSnapshot: actor.name,
    origemTipo: origin?.kind ?? "manual",
    ...(origin ? { origemId: origin.id, descricao: origin.description } : {}),
    ...(origin?.schedule ? { scheduleContext: origin.schedule } : {}),
    prioridade: args.prioridade,
    status: "pendente",
    alertaAtivo: false,
    despertadorAtivo: false,
    criadaEm: now,
    atualizadaEm: now,
    version: 1,
  });
  const task = (await ctx.db.get(taskId))!;
  await record(ctx, actor, task, args.operationId, fingerprint, "created");
  return taskId;
}
export const create = mutation({
  args: createValidator,
  handler: (ctx, args) => createAgendaTask(ctx, args),
});

export const update = mutation({
  args: {
    ...scopeArgs,
    ...input,
    taskId: v.id("tarefasAgenda"),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor, task } = await readable(
      ctx,
      args.credential,
      args.unit,
      args.taskId,
    );
    const validated = fields(args);
    const fingerprint = JSON.stringify({
      ...validated,
      unit: args.unit,
      taskId: args.taskId,
      expectedVersion: args.expectedVersion,
      responsavelId: args.responsavelId,
      prioridade: args.prioridade,
      kind: "updated",
    });
    const prior = await replay(ctx, actor, args.operationId, fingerprint);
    if (prior) return prior.taskId;
    if (
      (task.version ?? 0) !== args.expectedVersion ||
      task.status === "concluida" ||
      task.status === "cancelada"
    )
      throw new ConvexError({
        code: "VERSION_CONFLICT",
        message: "Compromisso alterado. Revise antes de salvar.",
      });
    const person = await owner(
      ctx,
      actor,
      args.unit,
      args.responsavelId,
      task.operadorResponsavelId,
    );
    await ctx.db.patch(task._id, {
      ...validated,
      prioridade: args.prioridade,
      modoOperacional: person.role,
      operadorResponsavelId: person._id,
      operadorResponsavelCodigo: person.operatorId,
      operadorResponsavelNomeSnapshot: person.name,
      version: (task.version ?? 0) + 1,
      atualizadaEm: new Date().toISOString(),
    });
    await record(
      ctx,
      actor,
      (await ctx.db.get(task._id))!,
      args.operationId,
      fingerprint,
      "updated",
      snapshot(task),
    );
    return task._id;
  },
});

export const complete = mutation({
  args: {
    ...scopeArgs,
    taskId: v.id("tarefasAgenda"),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor, task } = await readable(
      ctx,
      args.credential,
      args.unit,
      args.taskId,
    );
    const fingerprint = JSON.stringify({
      unit: args.unit,
      taskId: args.taskId,
      expectedVersion: args.expectedVersion,
      kind: "completed",
    });
    const prior = await replay(ctx, actor, args.operationId, fingerprint);
    if (prior) return prior.taskId;
    if (
      (task.version ?? 0) !== args.expectedVersion ||
      task.status === "concluida" ||
      task.status === "cancelada"
    )
      throw new ConvexError({
        code: "VERSION_CONFLICT",
        message: "Compromisso alterado. Revise antes de salvar.",
      });
    const now = new Date().toISOString();
    await ctx.db.patch(task._id, {
      status: "concluida",
      concluidaEm: now,
      atualizadaEm: now,
      version: (task.version ?? 0) + 1,
    });
    await record(
      ctx,
      actor,
      (await ctx.db.get(task._id))!,
      args.operationId,
      fingerprint,
      "completed",
      snapshot(task),
    );
    return task._id;
  },
});
