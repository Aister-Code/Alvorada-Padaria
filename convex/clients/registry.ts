import { ConvexError, v } from "convex/values";
import { internalMutation } from "../_generated/server";
import type { MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { getRuralCustomerCondition } from "../catalog/deliveryFeeUtils";
import {
  addressMatchKey,
  initialClientLimit,
  clientWarningReserve,
  defaultClientCep,
  defaultClientCity,
  defaultClientUf,
  generalClientName,
  isValidCpf,
  normalizeClientSearch,
  type ClientAddress,
} from "./contracts";

type Registration = Doc<"clientRegistrations">;
export type ClientActor = {
  kind: "operator" | "system";
  id: string;
  baseRole: string;
};
const systemActor: ClientActor = {
  kind: "system",
  id: "client_registry",
  baseRole: "system",
};
export function clientComplete(
  client: Pick<Registration, "kind" | "cpf" | "cpfAuthorized">,
) {
  return (
    client.kind === "general" ||
    Boolean(client.cpf && isValidCpf(client.cpf)) ||
    client.cpfAuthorized
  );
}
export function clientAuditState(client: Registration) {
  return {
    name: client.name,
    phone: client.phone,
    addresses: client.addresses,
    code: client.code,
    cpfPresent: Boolean(client.cpf),
    cpfLast4: client.cpf?.slice(-4),
    cpfAuthorized: client.cpfAuthorized,
    ruralCustomer: client.ruralCustomer,
    ruralOverride: client.ruralOverride,
    version: client.version,
  };
}
export async function auditClient(
  ctx: MutationCtx,
  client: Registration,
  action: string,
  actor: ClientActor,
  reason: string,
  before?: Registration,
) {
  await ctx.db.insert("clientAuditEvents", {
    clientId: client._id,
    unit: client.unit,
    action,
    actor,
    mode:
      actor.kind === "system"
        ? "integracao"
        : actor.baseRole === "gerente"
          ? "gerencia"
          : "atendimento",
    reason,
    timestamp: Date.now(),
    before: before ? clientAuditState(before) : undefined,
    after: clientAuditState(client),
  });
}
export async function ensureRegistry(ctx: MutationCtx) {
  const existing = await ctx.db
    .query("clientRegistry")
    .withIndex("by_key", (q) => q.eq("key", "clients"))
    .unique();
  if (existing) return existing;
  const now = Date.now();
  const generalId = await ctx.db.insert("clientRegistrations", {
    code: 1,
    unit: "*",
    kind: "general",
    name: generalClientName,
    phone: "",
    addresses: [],
    cpfAuthorized: false,
    ruralCustomer: false,
    version: 1,
    searchText: normalizeClientSearch(generalClientName),
    createdAt: now,
    updatedAt: now,
  });
  const general = await ctx.db.get(generalId);
  if (!general) throw Error("client_registry_unavailable");
  await auditClient(
    ctx,
    general,
    "general_client_created",
    systemActor,
    "DEC-CATALOGO-240",
  );
  const id = await ctx.db.insert("clientRegistry", {
    key: "clients",
    nextCode: 2,
    limit: initialClientLimit,
    version: 1,
    generalId,
    updatedAt: now,
  });
  const registry = await ctx.db.get(id);
  if (!registry) throw Error("client_registry_unavailable");
  return registry;
}
export async function allocateCode(ctx: MutationCtx) {
  const registry = await ensureRegistry(ctx);
  if (registry.nextCode > registry.limit)
    throw new ConvexError("client_registry_full");
  const code = registry.nextCode;
  await ctx.db.patch(registry._id, {
    nextCode: code + 1,
    version: registry.version + 1,
    updatedAt: Date.now(),
  });
  if (code >= registry.limit - clientWarningReserve + 1) {
    const key = `capacity:${registry.limit}`;
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    const changes = {
      lastCode: code,
      updatedAt: Date.now(),
      version: (issue?.version ?? 0) + 1,
    };
    if (issue) await ctx.db.patch(issue._id, changes);
    else
      await ctx.db.insert("clientIssues", {
        key,
        unit: "*",
        kind: "capacity",
        status: "open",
        clientIds: [],
        createdAt: Date.now(),
        ...changes,
      });
  }
  return code;
}
export function catalogAddresses(
  addresses: Doc<"catalogCustomerContexts">["addresses"],
  previous: readonly ClientAddress[] = [],
): ClientAddress[] {
  return addresses.map((address) => {
    const old = previous.find((value) => value.id === address.id);
    const sameLocation =
      old &&
      ["logradouro", "numero", "bairro", "complemento"].every(
        (key) =>
          old[key as keyof ClientAddress] ===
          address[key as keyof typeof address],
      );
    return {
      ...address,
      cidade: old?.cidade ?? defaultClientCity,
      uf: old?.uf ?? defaultClientUf,
      cep: old?.cep ?? defaultClientCep,
      locationConfirmed: Boolean(sameLocation && old.locationConfirmed),
    };
  });
}
export async function refreshAddressIssues(
  ctx: MutationCtx,
  client: Registration,
) {
  const entries = await ctx.db
    .query("clientAddressMatches")
    .withIndex("by_client", (q) => q.eq("clientId", client._id))
    .collect();
  const keys = new Set(entries.map((entry) => entry.key));
  for (const entry of entries) await ctx.db.delete(entry._id);
  if (client.kind !== "general" && !clientComplete(client)) {
    for (const address of client.addresses) {
      const key = addressMatchKey(address);
      keys.add(key);
      await ctx.db.insert("clientAddressMatches", {
        unit: client.unit,
        clientId: client._id,
        key,
      });
    }
  }
  for (const addressKey of keys) {
    const matches = await ctx.db
      .query("clientAddressMatches")
      .withIndex("by_unit_key", (q) =>
        q.eq("unit", client.unit).eq("key", addressKey),
      )
      .collect();
    const clientIds = [
      ...new Set(matches.map((entry) => entry.clientId)),
    ].sort();
    const key = `address:${client.unit}:${addressKey}`;
    const issue = await ctx.db
      .query("clientIssues")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    // An explicitly resolved group only reopens when a new registration joins it.
    const newMember =
      issue && clientIds.some((id) => !issue.clientIds.includes(id));
    if (
      clientIds.length > 1 &&
      (!issue || newMember || issue.status === "open")
    ) {
      if (issue) {
        if (
          JSON.stringify(issue.clientIds) !== JSON.stringify(clientIds) ||
          issue.status !== "open"
        )
          await ctx.db.patch(issue._id, {
            clientIds,
            status: "open",
            version: issue.version + 1,
            updatedAt: Date.now(),
          });
      } else
        await ctx.db.insert("clientIssues", {
          key,
          unit: client.unit,
          kind: "same_address",
          status: "open",
          clientIds,
          version: 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
    } else if (clientIds.length < 2 && issue?.status === "open") {
      await ctx.db.patch(issue._id, {
        status: "resolved",
        version: issue.version + 1,
        updatedAt: Date.now(),
        resolution: "Menos de dois cadastros incompletos neste endereço",
        resolvedBy: systemActor,
      });
    }
  }
}
export async function projectCatalogContext(
  ctx: MutationCtx,
  context: Doc<"catalogCustomerContexts">,
) {
  let client = context.registrationId
    ? await ctx.db.get(context.registrationId)
    : await ctx.db
        .query("clientRegistrations")
        .withIndex("by_context", (q) => q.eq("catalogContextId", context._id))
        .unique();
  const addresses = catalogAddresses(context.addresses, client?.addresses);
  const changes = {
    name: context.contact.name,
    phone: context.contact.phone,
    addresses,
    ruralCustomer: getRuralCustomerCondition(
      context.ruralCustomer,
      context.addresses,
      client?.ruralOverride,
    ),
    searchText: normalizeClientSearch(
      `${context.contact.name} ${context.contact.phone} ${context.contact.phone.replace(/\D/g, "")}`,
    ),
  };
  if (!client) {
    const id = await ctx.db.insert("clientRegistrations", {
      ...changes,
      code: await allocateCode(ctx),
      unit: context.unit,
      kind: "catalog",
      catalogContextId: context._id,
      cpfAuthorized: false,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    client = await ctx.db.get(id);
    if (!client) throw Error("client_registry_unavailable");
    await auditClient(
      ctx,
      client,
      "catalog_client_created",
      systemActor,
      "Cadastro salvo no cardápio",
    );
  } else if (
    JSON.stringify([
      client.name,
      client.phone,
      client.addresses,
      client.ruralCustomer,
    ]) !==
    JSON.stringify([
      changes.name,
      changes.phone,
      changes.addresses,
      changes.ruralCustomer,
    ])
  ) {
    const before = client;
    await ctx.db.patch(client._id, {
      ...changes,
      version: client.version + 1,
      updatedAt: Date.now(),
    });
    client = {
      ...client,
      ...changes,
      version: client.version + 1,
      updatedAt: Date.now(),
    };
    await auditClient(
      ctx,
      client,
      "catalog_client_updated",
      systemActor,
      "Dados próprios atualizados no cardápio",
      before,
    );
  }
  const ruralOverride = client.ruralOverride;
  if (
    context.registrationId !== client._id ||
    context.ruralCustomer !== client.ruralCustomer ||
    context.ruralOverride !== ruralOverride
  )
    await ctx.db.patch(context._id, {
      registrationId: client._id,
      ruralCustomer: client.ruralCustomer,
      ruralOverride,
    });
  await refreshAddressIssues(ctx, client);
  return client;
}

export const incorporateExisting = internalMutation({
  args: {
    phase: v.union(v.literal("legacy"), v.literal("catalog")),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    await ensureRegistry(ctx);
    // Internal, explicit local activation checkpoint. Existing IDs/data are not rewritten.
    const legacy =
      args.phase === "legacy"
        ? await ctx.db
            .query("clientes")
            .paginate({ numItems: 25, cursor: args.cursor })
        : null;
    let importedLegacy = 0,
      importedContexts = 0;
    for (const old of legacy?.page ?? []) {
      const existing = await ctx.db
        .query("clientRegistrations")
        .withIndex("by_legacy", (q) => q.eq("legacyClientId", old._id))
        .unique();
      if (existing) continue;
      const addresses = (old.enderecos ?? []).map((address, index) => ({
        id: `legacy-${index}`,
        logradouro: address.logradouro,
        numero: address.numero,
        bairro: address.bairro,
        complemento: address.complemento ?? "",
        referencia: address.referencia ?? "",
        cidade: address.cidade,
        uf: address.uf,
        cep: address.cep,
        locationConfirmed: true,
      }));
      const id = await ctx.db.insert("clientRegistrations", {
        code: await allocateCode(ctx),
        unit: old.unit,
        kind: "legacy",
        legacyClientId: old._id,
        name: old.nome,
        phone: old.telefone,
        addresses,
        cpf:
          old.cpf && isValidCpf(old.cpf)
            ? old.cpf.replace(/\D/g, "")
            : undefined,
        cpfAuthorized: false,
        ruralCustomer: getRuralCustomerCondition(false, addresses),
        version: 1,
        searchText: normalizeClientSearch(
          `${old.nome} ${old.telefone} ${old.telefone.replace(/\D/g, "")}`,
        ),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const client = await ctx.db.get(id);
      if (!client) throw Error("client_registry_unavailable");
      await auditClient(
        ctx,
        client,
        "legacy_client_linked",
        systemActor,
        "Vínculo ao cadastro legado; histórico preservado",
      );
      await refreshAddressIssues(ctx, client);
      importedLegacy++;
    }
    const contexts =
      args.phase === "catalog"
        ? await ctx.db
            .query("catalogCustomerContexts")
            .paginate({ numItems: 25, cursor: args.cursor })
        : null;
    for (const context of contexts?.page ?? []) {
      if (context.revokedAt !== undefined) continue;
      if (!context.registrationId) importedContexts++;
      await projectCatalogContext(ctx, context);
    }
    const page = legacy ?? contexts;
    if (!page) throw Error("client_import_unavailable");
    return {
      importedLegacy,
      importedContexts,
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});
