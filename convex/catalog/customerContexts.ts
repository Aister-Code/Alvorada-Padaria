import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import {
  catalogCustomerUnit,
  customerDataValidator,
  customerSnapshotValidator,
  isCustomerCredential,
  type CatalogCustomerData,
  type CatalogCustomerSnapshot,
} from "./customerContextContracts";
import { getRuralCustomerCondition } from "./deliveryFeeUtils";
import { projectCatalogContext } from "../clients/registry";

async function credentialDigest(credential: string): Promise<string> {
  if (!isCustomerCredential(credential)) {
    throw new ConvexError("customer_context_unavailable");
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(credential),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function findCustomerContext(ctx: QueryCtx, credential: string) {
  const hash = await credentialDigest(credential);
  return ctx.db
    .query("catalogCustomerContexts")
    .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
    .unique();
}

function snapshot(
  context: Doc<"catalogCustomerContexts">,
): CatalogCustomerSnapshot {
  return {
    contextId: context._id,
    unit: context.unit,
    version: context.version,
    contact: context.contact,
    addresses: context.addresses,
    selectedAddressId: context.selectedAddressId,
    ruralCustomer: context.ruralCustomer,
    ...(context.ruralOverride !== undefined
      ? { ruralOverride: context.ruralOverride }
      : {}),
  };
}

function normalizeData(data: CatalogCustomerData): CatalogCustomerData {
  const contact = {
    name: data.contact.name.trim(),
    phone: data.contact.phone.trim(),
  };
  if (!contact.name || !contact.phone) {
    throw new ConvexError("invalid_customer_data");
  }
  const ids = new Set<string>();
  const addresses = data.addresses.map((address) => {
    const normalized = {
      id: address.id.trim(),
      logradouro: address.logradouro.trim(),
      numero: address.numero.trim(),
      bairro: address.bairro.trim(),
      complemento: address.complemento.trim(),
      referencia: address.referencia.trim(),
    };
    if (
      !normalized.id ||
      !normalized.logradouro ||
      !normalized.numero ||
      !normalized.bairro ||
      ids.has(normalized.id)
    ) {
      throw new ConvexError("invalid_customer_data");
    }
    ids.add(normalized.id);
    return normalized;
  });
  const selectedAddressId = data.selectedAddressId?.trim() ?? null;
  if (selectedAddressId !== null && !ids.has(selectedAddressId)) {
    throw new ConvexError("invalid_customer_data");
  }
  return { contact, addresses, selectedAddressId };
}

function sameData(
  context: Doc<"catalogCustomerContexts">,
  data: CatalogCustomerData,
): boolean {
  return (
    context.contact.name === data.contact.name &&
    context.contact.phone === data.contact.phone &&
    context.selectedAddressId === data.selectedAddressId &&
    context.addresses.length === data.addresses.length &&
    context.addresses.every((address, index) =>
      (
        [
          "id",
          "logradouro",
          "numero",
          "bairro",
          "complemento",
          "referencia",
        ] as const
      ).every((key) => address[key] === data.addresses[index][key]),
    )
  );
}

export const open = mutation({
  args: {
    credential: v.string(),
    initialData: customerDataValidator,
    legacyRuralCustomer: v.optional(v.boolean()),
  },
  returns: customerSnapshotValidator,
  handler: async (ctx, args) => {
    const hash = await credentialDigest(args.credential);
    const existing = await ctx.db
      .query("catalogCustomerContexts")
      .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
      .unique();
    if (existing) {
      if (existing.revokedAt !== undefined) {
        throw new ConvexError("customer_context_unavailable");
      }
      return snapshot(existing);
    }
    const data = normalizeData(args.initialData);
    const now = Date.now();
    const value = {
      credentialHash: hash,
      unit: catalogCustomerUnit,
      version: 1,
      ...data,
      ruralCustomer: getRuralCustomerCondition(
        args.legacyRuralCustomer === true,
        data.addresses,
      ),
      createdAt: now,
      updatedAt: now,
    };
    const contextId = await ctx.db.insert("catalogCustomerContexts", value);
    const context = await ctx.db.get(contextId);
    if (!context) throw new ConvexError("customer_context_unavailable");
    await projectCatalogContext(ctx, context);
    const after = snapshot({ ...value, _id: contextId, _creationTime: now });
    await ctx.db.insert("catalogCustomerEvents", {
      contextId,
      unit: catalogCustomerUnit,
      actor: "customer_context",
      kind: "context_created",
      version: 1,
      timestamp: now,
      nextState: "active",
      after,
    });
    return after;
  },
});

export const read = query({
  args: { credential: v.string() },
  returns: v.union(customerSnapshotValidator, v.null()),
  handler: async (ctx, args) => {
    const context = await findCustomerContext(ctx, args.credential);
    return context && context.revokedAt === undefined
      ? snapshot(context)
      : null;
  },
});

export const save = mutation({
  args: {
    credential: v.string(),
    expectedVersion: v.number(),
    data: customerDataValidator,
  },
  returns: customerSnapshotValidator,
  handler: async (ctx, args) => {
    const context = await findCustomerContext(ctx, args.credential);
    if (!context || context.revokedAt !== undefined) {
      throw new ConvexError("customer_context_unavailable");
    }
    const data = normalizeData(args.data);
    if (
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 1
    ) {
      throw new ConvexError("customer_context_conflict");
    }
    // A retry after a lost response must not repeat the same edit/event.
    if (sameData(context, data)) return snapshot(context);
    if (context.version !== args.expectedVersion) {
      throw new ConvexError("customer_context_conflict");
    }
    const now = Date.now();
    const changes = {
      ...data,
      ruralCustomer: getRuralCustomerCondition(
        context.ruralCustomer,
        data.addresses,
        context.ruralOverride,
      ),
      version: context.version + 1,
      updatedAt: now,
    };
    const before = snapshot(context);
    const after = snapshot({ ...context, ...changes });
    await ctx.db.patch(context._id, changes);
    await projectCatalogContext(ctx, { ...context, ...changes });
    await ctx.db.insert("catalogCustomerEvents", {
      contextId: context._id,
      unit: context.unit,
      actor: "customer_context",
      kind: "customer_data_saved",
      version: after.version,
      timestamp: now,
      previousState: "active",
      nextState: "active",
      before,
      after,
    });
    return after;
  },
});

export const revoke = mutation({
  args: { credential: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const context = await findCustomerContext(ctx, args.credential);
    if (!context || context.revokedAt !== undefined) return null;
    const now = Date.now();
    const changes = {
      version: context.version + 1,
      revokedAt: now,
      updatedAt: now,
    };
    const before = snapshot(context);
    const after = snapshot({ ...context, ...changes });
    await ctx.db.patch(context._id, changes);
    await ctx.db.insert("catalogCustomerEvents", {
      contextId: context._id,
      unit: context.unit,
      actor: "customer_context",
      kind: "context_revoked",
      version: after.version,
      timestamp: now,
      previousState: "active",
      nextState: "revoked",
      before,
      after,
    });
    return null;
  },
});
