import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator, type PaginationOptions } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { api } from "../_generated/api";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  clientProfileValidator,
  clientBatchSize,
  clientWarningReserve,
  normalizeClientSearch,
  isValidCpf,
} from "./contracts";
import {
  allocateCode,
  auditClient,
  clientComplete,
  clientAuditState,
  ensureRegistry,
  refreshAddressIssues,
  type ClientActor,
} from "./registry";
import { getRuralCustomerCondition } from "../catalog/deliveryFeeUtils";
import { bagInputValidator } from "../catalog/bagContracts";
import { event as orderEvent } from "../venda/presencialUtils";
import { effectiveReceipt } from "../operations/changesHelpers";
import { financialRecord } from "../operations/financeHelpers";
import {
  rankNameMatch,
  nameSearchPhase,
  type NameSearchPhase,
} from "../textSearch";

type Context = QueryCtx | MutationCtx;
const accessArgs = { credential: v.string(), unit: v.string() };
const writeArgs = { ...accessArgs, requestId: v.string() };
async function authorize(
  ctx: Context,
  args: { credential: string; unit: string },
  manager = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(
      session.operator,
      manager ? ["gerente"] : ["gerente", "atendente", "caixa"],
      args.unit,
    )
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
function actor(operator: Doc<"operators">): ClientActor {
  return { kind: "operator", id: operator.operatorId, baseRole: operator.role };
}
async function getClient(
  ctx: Context,
  id: Id<"clientRegistrations">,
  unit: string,
) {
  const client = await ctx.db.get(id);
  if (!client || (client.unit !== unit && client.kind !== "general"))
    throw new ConvexError("client_unavailable");
  return client;
}
export function clientSummary(client: Doc<"clientRegistrations">) {
  return {
    _id: client._id,
    code: client.code,
    unit: client.unit,
    kind: client.kind,
    name: client.name,
    phone: client.phone,
    complete: clientComplete(client),
    ruralCustomer: client.ruralCustomer,
    version: client.version,
  };
}
function requireReason(reason?: string) {
  if (!reason?.trim()) throw new ConvexError("client_reason_required");
  return reason.trim();
}
async function receipt(
  ctx: MutationCtx,
  actorId: string,
  requestId: string,
  data: unknown,
) {
  if (!/^[a-f0-9]{64}$/.test(requestId))
    throw new ConvexError("client_operation_conflict");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const existing = await ctx.db
    .query("clientOperationReceipts")
    .withIndex("by_request", (q) =>
      q.eq("actorId", actorId).eq("requestId", requestId),
    )
    .unique();
  if (existing && existing.fingerprint !== fingerprint)
    throw new ConvexError("client_operation_conflict");
  return { existing, fingerprint };
}
async function recordReceipt(
  ctx: MutationCtx,
  actorId: string,
  requestId: string,
  fingerprint: string,
  clientId: Id<"clientRegistrations">,
) {
  await ctx.db.insert("clientOperationReceipts", {
    actorId,
    requestId,
    fingerprint,
    clientId,
    timestamp: Date.now(),
  });
}
function assertVersion(actual: number, expected?: number) {
  if (!Number.isSafeInteger(expected) || actual !== expected)
    throw new ConvexError("client_conflict");
}

const similarCursorPrefix = "similar-clients-v1:";
type SimilarSearchArgs = {
  unit: string;
  search: string;
  match?: NameSearchPhase;
  paginationOpts: PaginationOptions;
};
function similarCursor(args: SimilarSearchArgs, cursor: string) {
  return (
    similarCursorPrefix +
    encodeURIComponent(
      JSON.stringify({
        unit: args.unit,
        search: normalizeClientSearch(args.search.trim()),
        match: args.match,
        cursor,
      }),
    )
  );
}
function readSimilarCursor(args: SimilarSearchArgs, cursor?: string | null) {
  if (cursor === null || cursor === undefined) return cursor;
  try {
    if (!cursor.startsWith(similarCursorPrefix)) throw Error("cursor");
    const value = JSON.parse(
      decodeURIComponent(cursor.slice(similarCursorPrefix.length)),
    );
    if (
      value.unit !== args.unit ||
      value.search !== normalizeClientSearch(args.search.trim()) ||
      value.match !== args.match ||
      typeof value.cursor !== "string" ||
      !/[a-z]/.test(value.search)
    )
      throw Error("cursor");
    return value.cursor as string;
  } catch {
    throw new ConvexError("client_invalid_search_cursor");
  }
}
async function similarClientPage(ctx: QueryCtx, args: SimilarSearchArgs) {
  const page = await ctx.db
    .query("clientRegistrations")
    .withIndex("by_unit_code", (q) => q.eq("unit", args.unit))
    .paginate({
      ...args.paginationOpts,
      cursor: readSimilarCursor(args, args.paginationOpts.cursor) ?? null,
      endCursor: readSimilarCursor(args, args.paginationOpts.endCursor),
      numItems: Math.min(100, Math.max(50, args.paginationOpts.numItems)),
      maximumRowsRead: Math.min(
        100,
        args.paginationOpts.maximumRowsRead ?? 100,
      ),
      maximumBytesRead: Math.min(
        2000000,
        args.paginationOpts.maximumBytesRead ?? 2000000,
      ),
    });
  const matches = page.page
    .map((client) => ({
      client,
      rank: rankNameMatch(client.name, args.search),
    }))
    .filter(
      (entry) =>
        entry.rank !== null &&
        (!args.match || nameSearchPhase(entry.rank) === args.match),
    )
    .sort((a, b) => a.rank! - b.rank! || a.client.code - b.client.code);
  return {
    ...page,
    page: matches.map(({ client }) => clientSummary(client)),
    continueCursor: similarCursor(args, page.continueCursor),
    ...(page.splitCursor
      ? { splitCursor: similarCursor(args, page.splitCursor) }
      : {}),
  };
}
export const list = query({
  args: {
    ...accessArgs,
    search: v.string(),
    match: v.optional(
      v.union(v.literal("direct"), v.literal("similar"), v.literal("other")),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const search = normalizeClientSearch(args.search.trim());
    if (args.match === "similar" || args.match === "other")
      return similarClientPage(ctx, args);
    if (
      args.paginationOpts.cursor?.startsWith(similarCursorPrefix) ||
      args.paginationOpts.endCursor?.startsWith(similarCursorPrefix)
    )
      return similarClientPage(ctx, args);
    if (/^\d+$/.test(search)) {
      const client = await ctx.db
        .query("clientRegistrations")
        .withIndex("by_code", (q) => q.eq("code", Number(search)))
        .unique();
      if (client && (client.unit === args.unit || client.kind === "general"))
        return {
          page: [clientSummary(client)],
          isDone: true,
          continueCursor: "",
        };
    }
    if (
      search &&
      /[a-z]/.test(search) &&
      !args.paginationOpts.cursor &&
      !args.paginationOpts.endCursor
    ) {
      const exact = await ctx.db
        .query("clientRegistrations")
        .withSearchIndex("by_search", (q) =>
          q.search("searchText", search).eq("unit", args.unit),
        )
        .take(1);
      if (!exact.length && args.match !== "direct")
        return similarClientPage(ctx, args);
    }
    const results = search
      ? await ctx.db
          .query("clientRegistrations")
          .withSearchIndex("by_search", (q) =>
            q.search("searchText", search).eq("unit", args.unit),
          )
          .paginate(args.paginationOpts)
      : await ctx.db
          .query("clientRegistrations")
          .withIndex("by_unit_code", (q) => q.eq("unit", args.unit))
          .paginate(args.paginationOpts);
    return {
      ...results,
      page: results.page
        .filter(
          (client) =>
            args.match !== "direct" ||
            !/[a-z]/.test(search) ||
            normalizeClientSearch(client.searchText).includes(search) ||
            nameSearchPhase(rankNameMatch(client.name, search) ?? Infinity) ===
              "direct",
        )
        .map(clientSummary),
    };
  },
});
export const get = query({
  args: { ...accessArgs, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const client = await getClient(ctx, args.clientId, args.unit);
    // The credential, context link and internal legacy ID never leave this response.
    return {
      ...clientSummary(client),
      addresses: client.addresses,
      cpf: client.cpf ?? "",
      cpfAuthorized: client.cpfAuthorized,
      cpfAuthorization: client.cpfAuthorization,
      ruralOverride: client.ruralOverride,
    };
  },
});
export const registryState = query({
  args: accessArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const registry = await ctx.db
      .query("clientRegistry")
      .withIndex("by_key", (q) => q.eq("key", "clients"))
      .unique();
    if (!registry) return null;
    const general = await ctx.db.get(registry.generalId);
    return {
      limit: registry.limit,
      nextCode: registry.nextCode,
      version: registry.version,
      warning:
        registry.nextCode - 1 >= registry.limit - clientWarningReserve + 1,
      general: general ? clientSummary(general) : null,
    };
  },
});
export const deliveryContact = query({
  args: { ...accessArgs, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const client = await getClient(ctx, args.clientId, args.unit);
    return {
      name: client.name,
      phone: client.phone,
      addresses: client.addresses,
    };
  },
});
export const attentionSummary = query({
  args: accessArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, args, true);
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "open"),
      )
      .first();
    return { pending: Boolean(issue) };
  },
});

export const save = mutation({
  args: {
    ...writeArgs,
    clientId: v.optional(v.id("clientRegistrations")),
    expectedVersion: v.optional(v.number()),
    profile: clientProfileValidator,
    cpf: v.string(),
    ruralOverride: v.optional(v.boolean()),
    authorizeWithoutCpf: v.optional(v.boolean()),
    requestAuthorization: v.optional(v.boolean()),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const operator = await authorize(
      ctx,
      args,
      args.ruralOverride !== undefined ||
        args.authorizeWithoutCpf !== undefined,
    );
    const operation = await receipt(ctx, operator.operatorId, args.requestId, {
      ...args,
      credential: undefined,
      requestId: undefined,
    });
    if (operation.existing)
      return clientSummary(
        await getClient(ctx, operation.existing.clientId, args.unit),
      );
    const previous = args.clientId
      ? await getClient(ctx, args.clientId, args.unit)
      : null;
    if (previous?.kind === "general")
      throw new ConvexError("client_general_protected");
    if (previous) assertVersion(previous.version, args.expectedVersion);
    const name = args.profile.name.trim(),
      phone = args.profile.phone.trim();
    if (!name || !phone) throw new ConvexError("invalid_customer_data");
    const ids = new Set<string>();
    const addresses = args.profile.addresses.map((address) => {
      const normalized = Object.fromEntries(
        Object.entries(address).map(([key, value]) => [
          key,
          typeof value === "string" ? value.trim() : value,
        ]),
      ) as typeof address;
      if (
        !normalized.id ||
        !normalized.logradouro ||
        !normalized.numero ||
        !normalized.bairro ||
        ids.has(normalized.id)
      )
        throw new ConvexError("invalid_customer_data");
      ids.add(normalized.id);
      return normalized;
    });
    const cpf = args.cpf.replace(/\D/g, "");
    if (cpf && !isValidCpf(cpf)) throw new ConvexError("client_invalid_cpf");
    const reason =
      args.ruralOverride !== undefined || args.authorizeWithoutCpf !== undefined
        ? requireReason(args.reason)
        : (args.reason?.trim() ?? "Atualização cadastral");
    const cpfAuthorized = cpf
      ? false
      : (args.authorizeWithoutCpf ?? previous?.cpfAuthorized ?? false);
    const cpfAuthorization = cpf
      ? undefined
      : args.authorizeWithoutCpf === true
        ? {
            operatorId: operator.operatorId,
            reason,
            timestamp: Date.now(),
          }
        : args.authorizeWithoutCpf === false
          ? undefined
          : previous?.cpfAuthorization;
    const ruralOverride = args.ruralOverride ?? previous?.ruralOverride;
    const changes = {
      name,
      phone,
      addresses,
      cpf: cpf || undefined,
      cpfAuthorized,
      cpfAuthorization,
      ruralOverride,
      ruralCustomer: getRuralCustomerCondition(
        previous?.ruralCustomer ?? false,
        addresses,
        ruralOverride,
      ),
      searchText: normalizeClientSearch(
        `${name} ${phone} ${phone.replace(/\D/g, "")}`,
      ),
      version: (previous?.version ?? 0) + 1,
      updatedAt: Date.now(),
    };
    const id =
      previous?._id ??
      (await ctx.db.insert("clientRegistrations", {
        ...changes,
        code: await allocateCode(ctx),
        unit: args.unit,
        kind: "presencial",
        createdAt: Date.now(),
      }));
    if (previous) await ctx.db.patch(id, changes);
    const current = await ctx.db.get(id);
    if (!current) throw new ConvexError("client_unavailable");
    if (current.catalogContextId) {
      const context = await ctx.db.get(current.catalogContextId);
      if (context && context.revokedAt === undefined) {
        const { ruralCustomer } = current;
        // Only public contact/address fields are reflected; CPF and authorization remain private.
        await ctx.db.patch(context._id, {
          contact: { name, phone },
          addresses: addresses.map(
            ({ id, logradouro, numero, bairro, complemento, referencia }) => ({
              id,
              logradouro,
              numero,
              bairro,
              complemento,
              referencia,
            }),
          ),
          selectedAddressId: addresses.some(
            (a) => a.id === context.selectedAddressId,
          )
            ? context.selectedAddressId
            : null,
          ruralCustomer,
          ruralOverride,
          version: context.version + 1,
          updatedAt: Date.now(),
        });
      }
    }
    await auditClient(
      ctx,
      current,
      args.authorizeWithoutCpf === true
        ? "cpf_exception_authorized"
        : args.ruralOverride !== undefined
          ? "rural_condition_changed"
          : "client_saved",
      actor(operator),
      reason,
      previous ?? undefined,
    );
    await refreshAddressIssues(ctx, current);
    const issueKey = `cpf:${id}`;
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_key", (q) => q.eq("key", issueKey))
      .unique();
    if (
      args.requestAuthorization &&
      !clientComplete(current) &&
      (!issue || issue.status !== "open")
    ) {
      if (issue)
        await ctx.db.patch(issue._id, {
          status: "open",
          version: issue.version + 1,
          updatedAt: Date.now(),
        });
      else
        await ctx.db.insert("clientIssues", {
          key: issueKey,
          unit: args.unit,
          kind: "cpf_authorization",
          status: "open",
          clientIds: [id],
          version: 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      await auditClient(
        ctx,
        current,
        "cpf_authorization_requested",
        actor(operator),
        "Solicitação de cadastro completo sem CPF",
      );
    } else if (clientComplete(current) && issue?.status === "open") {
      await ctx.db.patch(issue._id, {
        status: "resolved",
        version: issue.version + 1,
        updatedAt: Date.now(),
        resolution: reason,
        resolvedBy: actor(operator),
      });
    }
    await recordReceipt(
      ctx,
      operator.operatorId,
      args.requestId,
      operation.fingerprint,
      id,
    );
    return clientSummary(current);
  },
});

export const issues = query({
  args: { ...accessArgs, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await authorize(ctx, args, true);
    const page = await ctx.db
      .query("clientIssues")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "open"),
      )
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (issue) => ({
          ...issue,
          clients: (
            await Promise.all(issue.clientIds.map((id) => ctx.db.get(id)))
          )
            .filter(
              (client): client is Doc<"clientRegistrations"> =>
                client !== null && client.unit === args.unit,
            )
            .map(clientSummary),
        })),
      ),
    };
  },
});
export const capacityIssue = query({
  args: accessArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, args, true);
    const registry = await ctx.db
      .query("clientRegistry")
      .withIndex("by_key", (q) => q.eq("key", "clients"))
      .unique();
    if (!registry) return null;
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_key", (q) => q.eq("key", `capacity:${registry.limit}`))
      .unique();
    return issue?.status === "open"
      ? {
          lastCode: issue.lastCode ?? 0,
          version: issue.version,
          limit: registry.limit,
          remaining: registry.limit - registry.nextCode + 1,
        }
      : null;
  },
});
export const resolveIssue = mutation({
  args: {
    ...writeArgs,
    issueId: v.id("clientIssues"),
    expectedVersion: v.number(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const operator = await authorize(ctx, args, true);
    const issue = await ctx.db.get(args.issueId);
    if (!issue || issue.unit !== args.unit || issue.kind === "capacity")
      throw new ConvexError("client_unavailable");
    const reason = requireReason(args.reason);
    if (
      issue.status === "resolved" &&
      issue.resolvedBy?.id === operator.operatorId &&
      issue.resolution === reason
    )
      return null;
    assertVersion(issue.version, args.expectedVersion);
    await ctx.db.patch(issue._id, {
      status: "resolved",
      version: issue.version + 1,
      updatedAt: Date.now(),
      resolvedBy: actor(operator),
      resolution: reason,
    });
    for (const id of issue.clientIds) {
      const client = await getClient(ctx, id, args.unit);
      await auditClient(
        ctx,
        client,
        "client_issue_resolved",
        actor(operator),
        reason,
      );
    }
    return null;
  },
});
export const extendCapacity = mutation({
  args: { ...writeArgs, expectedLimit: v.number(), reason: v.string() },
  handler: async (ctx, args) => {
    const operator = await authorize(ctx, args, true);
    const reason = requireReason(args.reason);
    const operation = await receipt(ctx, operator.operatorId, args.requestId, {
      action: "extend",
      unit: args.unit,
      expectedLimit: args.expectedLimit,
      reason,
    });
    const registry = await ensureRegistry(ctx);
    if (operation.existing) return { limit: registry.limit };
    if (
      registry.limit !== args.expectedLimit ||
      !Number.isSafeInteger(registry.limit + clientBatchSize)
    )
      throw new ConvexError("client_conflict");
    const limit = registry.limit + clientBatchSize;
    await ctx.db.patch(registry._id, {
      limit,
      version: registry.version + 1,
      updatedAt: Date.now(),
    });
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_key", (q) => q.eq("key", `capacity:${registry.limit}`))
      .unique();
    if (issue)
      await ctx.db.patch(issue._id, {
        status: "resolved",
        version: issue.version + 1,
        updatedAt: Date.now(),
        resolvedBy: actor(operator),
        resolution: reason,
      });
    const general = await ctx.db.get(registry.generalId);
    if (!general) throw new ConvexError("client_unavailable");
    await ctx.db.insert("clientAuditEvents", {
      clientId: general._id,
      unit: args.unit,
      action: "client_capacity_extended",
      mode: "gerencia",
      reason,
      actor: actor(operator),
      timestamp: Date.now(),
      after: clientAuditState(general),
      previousLimit: registry.limit,
      nextLimit: limit,
    });
    await recordReceipt(
      ctx,
      operator.operatorId,
      args.requestId,
      operation.fingerprint,
      general._id,
    );
    return { limit };
  },
});
export const history = query({
  args: {
    ...accessArgs,
    clientId: v.id("clientRegistrations"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args, true);
    await getClient(ctx, args.clientId, args.unit);
    return ctx.db
      .query("clientAuditEvents")
      .withIndex("by_client", (q) => q.eq("clientId", args.clientId))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

const clientOrderStatus: Record<string, string> = {
  aberto: "Em aberto",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  em_entrega: "Em entrega",
  entregue: "Entregue",
  fechado: "Fechado",
};

export const orders = query({
  args: {
    ...accessArgs,
    clientId: v.id("clientRegistrations"),
    source: v.union(v.literal("native"), v.literal("catalog")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const operator = await authorize(ctx, args);
    const client = await getClient(ctx, args.clientId, args.unit);
    if (client.kind === "general" && !hasOperationalRole(operator, ["gerente"], args.unit))
      throw new ConvexError("client_forbidden");
    const options = {
      ...args.paginationOpts,
      numItems: Math.min(30, Math.max(1, args.paginationOpts.numItems)),
      maximumRowsRead: 120,
      maximumBytesRead: 1_000_000,
    };
    if (args.source === "catalog") {
      if (args.unit !== "matriz") return { page: [], isDone: true, continueCursor: "" };
      const result = await ctx.db.query("catalogOrderRequests")
        .withIndex("by_client", q => q.eq("unit", "matriz").eq("registrationId", client._id))
        .order("desc").paginate(options);
      const page = await Promise.all(result.page.map(async order => {
        const receipt = effectiveReceipt(order);
        const finance = await financialRecord(ctx, args.unit, { kind: "catalog", requestId: order._id });
        return {
          key: order._id as string,
          at: order.submittedAt,
          number: order.protocolNumber === undefined ? null : String(order.protocolNumber).padStart(6, "0"),
          channel: receipt.delivery.fulfillment === "pickup" ? "Cardápio · Retirada" : "Cardápio · Delivery",
          status: order.cancelled ? "Cancelado" : finance?.finalized ? "Quitado" :
            order.attendanceState === "aceito" ? "Aceito" : "Aguardando atendimento",
          totalCents: receipt.totalCents,
        };
      }));
      return { ...result, page };
    }
    const result = await ctx.db.query("pedidos")
      .withIndex("by_registered_client", q => q.eq("unit", args.unit).eq("clientRegistrationId", client._id))
      .filter(q => q.or(q.eq(q.field("statusEntidade"), "ativo"), q.neq(q.field("adjustmentCancelled"), undefined)))
      .order("desc").paginate(options);
    const page = await Promise.all(result.page.map(async order => {
      const at = Date.parse(order.dataAbertura);
      const finance = await financialRecord(ctx, args.unit, { kind: "presencial", pedidoId: order._id });
      return {
        key: order._id as string,
        at: Number.isFinite(at) ? at : order._creationTime,
        number: order.numero,
        channel: order.modalidadeAtendimento === "mesa" ? "Mesas"
          : order.modalidadeAtendimento === "delivery" ? "Delivery"
          : order.modalidadeAtendimento === "retirada" ? "Retirada" : "Balcão",
        status: order.status === "cancelado" || order.adjustmentCancelled ? "Cancelado"
          : order.status === "pago" || finance?.finalized ? "Quitado" : (clientOrderStatus[order.status] ?? "Pedido registrado"),
        totalCents: Math.round(order.totalLiquido * 100),
      };
    }));
    return { ...result, page };
  },
});

export const selectForOrder = mutation({
  args: {
    ...writeArgs,
    pedidoId: v.id("pedidos"),
    clientId: v.id("clientRegistrations"),
    expectedClientId: v.union(v.id("clientRegistrations"), v.null()),
    expectedClientVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const operator = await authorize(ctx, args);
    const operation = await receipt(ctx, operator.operatorId, args.requestId, {
      ...args,
      credential: undefined,
      requestId: undefined,
      action: "select_order_client",
    });
    const order = await ctx.db.get(args.pedidoId);
    if (
      !order ||
      order.unit !== args.unit ||
      order.statusEntidade !== "ativo" ||
      order.presencialComandaId ||
      order.encomenda
    )
      throw new ConvexError("client_unavailable");
    if (operation.existing) {
      if (operation.existing.orderId !== order._id)
        throw new ConvexError("client_operation_conflict");
      return { clientId: operation.existing.clientId };
    }
    if (!["aberto", "reaberto"].includes(order.status))
      throw new ConvexError("client_unavailable");
    if ((order.clientRegistrationId ?? null) !== args.expectedClientId)
      throw new ConvexError("client_order_conflict");
    const client = await getClient(ctx, args.clientId, args.unit);
    assertVersion(client.version, args.expectedClientVersion);
    if (client.kind === "general" && order.modalidadeAtendimento === "delivery")
      throw new ConvexError("invalid_customer_data");
    const items = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    if (
      items.some(
        (item) =>
          item.unit !== args.unit ||
          (item.statusEntidade === "ativo" &&
            item.presencialSentAt !== undefined),
      )
    )
      throw new ConvexError("client_unavailable");
    const changed = order.clientRegistrationId !== client._id;
    await ctx.db.patch(order._id, {
      clientRegistrationId: client._id,
      clienteId: client.legacyClientId,
      clienteNomeSnapshot: client.name,
      clienteTelefoneSnapshot:
        client.kind === "general" ? undefined : client.phone,
      ...(changed && order.modalidadeAtendimento === "delivery"
        ? { enderecoEntrega: undefined }
        : {}),
    });
    if (
      changed ||
      order.clienteNomeSnapshot !== client.name ||
      order.clienteTelefoneSnapshot !==
        (client.kind === "general" ? undefined : client.phone)
    ) {
      await auditClient(
        ctx,
        client,
        "client_selected_for_order",
        actor(operator),
        `Pedido ${order.numero}`,
      );
      await orderEvent(ctx, order, operator, "cliente_alterado", {
        before: {
          clientId: order.clientRegistrationId,
          name: order.clienteNomeSnapshot,
        },
        after: { clientId: client._id, name: client.name },
      });
    }
    await ctx.db.insert("clientOperationReceipts", {
      actorId: operator.operatorId,
      requestId: args.requestId,
      fingerprint: operation.fingerprint,
      clientId: client._id,
      orderId: order._id,
      orderNumber: order.numero,
      timestamp: Date.now(),
    });
    return { clientId: client._id };
  },
});

export const createOrder = mutation({
  args: {
    ...writeArgs,
    clientId: v.id("clientRegistrations"),
    canal: v.string(),
    modalidade: v.string(),
    observacoes: v.optional(v.string()),
    items: v.optional(v.array(bagInputValidator)),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ pedidoId: Id<"pedidos">; numero: string }> => {
    const operator = await authorize(ctx, args);
    const operation = await receipt(ctx, operator.operatorId, args.requestId, {
      ...args,
      credential: undefined,
      requestId: undefined,
      action: "open_order",
    });
    if (operation.existing?.orderId && operation.existing.orderNumber)
      return {
        pedidoId: operation.existing.orderId,
        numero: operation.existing.orderNumber,
      };
    const client = await getClient(ctx, args.clientId, args.unit);
    if (client.kind === "general" && args.modalidade === "delivery")
      throw new ConvexError("invalid_customer_data");
    // Existing financial mutations are unchanged. This wrapper derives actor/unit/client privately.
    // Opening an order is still governed by the existing PDV transaction and its own history.
    const result = await ctx.runMutation(api.venda.pedidos.criarPedido, {
      credential: args.credential,
      unit: args.unit,
      canalOrigem: args.canal,
      modalidadeAtendimento: args.modalidade,
      operadorAberturaId: operator._id,
      clienteId: client.legacyClientId,
      clienteNomeSnapshot: client.name,
      clienteTelefoneSnapshot:
        client.kind === "general" ? undefined : client.phone,
      observacoes: args.observacoes,
    });
    await ctx.db.patch(result.pedidoId, { clientRegistrationId: client._id });
    if (args.items !== undefined) {
      // Nested mutations share this transaction: a rejected first item must not
      // leave an empty order, consume a number, or commit either receipt.
      await ctx.runMutation(api.venda.configuredItems.add, {
        credential: args.credential,
        unit: args.unit,
        requestId: args.requestId,
        pedidoId: result.pedidoId,
        expectedItems: [],
        items: args.items,
      });
    }
    await auditClient(
      ctx,
      client,
      "client_selected_for_order",
      actor(operator),
      `Pedido ${result.numero}`,
    );
    await ctx.db.insert("clientOperationReceipts", {
      actorId: operator.operatorId,
      requestId: args.requestId,
      fingerprint: operation.fingerprint,
      clientId: client._id,
      orderId: result.pedidoId,
      orderNumber: result.numero,
      timestamp: Date.now(),
    });
    return result;
  },
});
