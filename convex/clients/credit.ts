import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { authorize } from "../operations/finance";
import { basketOrder } from "../operations/basketContracts";
import {
  financialRecord,
  financialSource,
  syncFinancialCompletion,
} from "../operations/financeHelpers";
import { netReceived } from "../operations/financeContracts";
import { dispatchKey } from "../operations/dispatchContracts";
import { changeSource } from "../operations/changesHelpers";
import { hasOperationalRole } from "../auth/rolePermissions";
import { customerForOrder } from "./orderCustomer";
import { creditPlan } from "./creditContracts";
import {
  creditInstallments,
  defaultCreditPlans,
  validateCreditPlan,
  creditPlanSignature,
  remainingInstallments,
} from "./creditModel";
import type { Id } from "../_generated/dataModel";
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(v.literal("atendimento"), v.literal("caixa")),
};
async function reviewPreview(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: Parameters<typeof financialSource>[2],
) {
  const source = await financialSource(ctx, unit, order),
    record = await financialRecord(ctx, unit, order);
  if (
    !source.credit?.needsReview ||
    source.cancelled ||
    record?.saleId ||
    record?.issue ||
    source.credit.contractId
  )
    return null;
  const terms = (await ctx.db.get(source.credit.id))!;
  const principalCents =
    terms.principalCents +
    source.baseTotalCents -
    (terms.sourceTotalCents ?? source.baseTotalCents);
  if (principalCents <= 0) return null;
  const parts = creditInstallments(
    principalCents,
    terms.plan,
    source.credit.startedAt,
  );
  const batches = await ctx.db
    .query("customerReceiptBatches")
    .withIndex("by_client", (q) =>
      q.eq("unit", unit).eq("clientId", terms.clientId),
    )
    .collect();
  const explicit: Record<number, number> = {};
  for (const batch of batches.filter((b) => b.at >= terms.grantedAt))
    for (const allocation of batch.allocations)
      for (const part of parts)
        if (allocation.key === `${terms.orderKey}/${part.number}`)
          explicit[part.number] =
            (explicit[part.number] ?? 0) + allocation.amountCents;
  try {
    const installments = remainingInstallments(
      parts,
      Math.max(0, netReceived(record) - (terms.receivedAtGrantCents ?? 0)),
      explicit,
    );
    const totalCents =
      source.baseTotalCents + parts.reduce((s, p) => s + p.interestCents, 0);
    if (netReceived(record) > totalCents) return null;
    return {
      principalCents,
      totalCents,
      balanceCents: totalCents - netReceived(record),
      installments,
    };
  } catch {
    return null;
  }
}
export async function requireCreditClient(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  id: Id<"clientRegistrations">,
) {
  const client = await ctx.db.get(id);
  if (!client || client.unit !== unit || client.kind === "general")
    throw new ConvexError("credit_client_required");
  return client;
}
export const settings = query({
  args: { ...scope, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const client = await requireCreditClient(ctx, args.unit, args.clientId);
    const config = await ctx.db
      .query("customerCreditSettings")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", client._id),
      )
      .unique();
    return {
      version: config?.version ?? 0,
      plans: config?.plans ?? defaultCreditPlans,
      canConfigure: hasOperationalRole(actor, ["gerente"], args.unit),
      client: { id: client._id, name: client.name },
      accounts: hasOperationalRole(actor, ["gerente"], args.unit)
        ? (await ctx.db.query("financialAccounts").collect())
            .filter((a) => a.active && a.kind === "revenue")
            .map((a) => ({ id: a._id, name: a.name, code: a.code }))
        : [],
    };
  },
});
export const saveSettings = mutation({
  args: {
    ...scope,
    clientId: v.id("clientRegistrations"),
    expectedVersion: v.number(),
    plans: v.array(creditPlan),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!hasOperationalRole(actor, ["gerente"], args.unit))
      throw new ConvexError("client_forbidden");
    await requireCreditClient(ctx, args.unit, args.clientId);
    if (
      args.plans.length !== 3 ||
      new Set(args.plans.map((p) => p.key)).size !== 3
    )
      throw new ConvexError("credit_invalid_term");
    for (const plan of args.plans) {
      validateCreditPlan(plan);
      if ((plan.monthlyRateBps ?? 0) > 0) {
        const account = plan.interestAccountId
          ? await ctx.db.get(plan.interestAccountId)
          : null;
        if (!account?.active || account.kind !== "revenue")
          throw new ConvexError("credit_interest_account_required");
      }
    }
    const old = await ctx.db
      .query("customerCreditSettings")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", args.clientId),
      )
      .unique();
    if ((old?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("credit_conflict");
    const value = {
      unit: args.unit,
      clientId: args.clientId,
      plans: args.plans,
      version: (old?.version ?? 0) + 1,
      updatedBy: actor._id,
      updatedAt: Date.now(),
    };
    if (old) await ctx.db.patch(old._id, value);
    else await ctx.db.insert("customerCreditSettings", value);
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: args.clientId,
      kind: "credit_settings",
      actorId: actor._id,
      actorName: actor.name,
      at: value.updatedAt,
      detail: JSON.stringify({ before: old?.plans, after: value.plans }),
    });
    return value.version;
  },
});
export const order = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    const identity = await customerForOrder(ctx, args.unit, args.order);
    const client = identity.id ? await ctx.db.get(identity.id) : null;
    if (!client || client.kind === "general") return null;
    await requireCreditClient(ctx, args.unit, client._id);
    const source = await financialSource(ctx, args.unit, args.order),
      change = await changeSource(ctx, args.unit, args.order),
      record = await financialRecord(ctx, args.unit, args.order);
    const settings = await ctx.db
      .query("customerCreditSettings")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", client._id),
      )
      .unique();
    const contracts = await ctx.db
      .query("publicSupplyContracts")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", client._id),
      )
      .collect();
    return {
      clientId: client._id,
      name: client.name,
      version: record?.version ?? 0,
      fingerprint: change.fingerprint,
      baseTotalCents: source.baseTotalCents,
      totalCents: source.totalCents,
      receivedCents: netReceived(record),
      serviceStartAt: source.actualStartAt ?? null,
      credit: source.credit,
      review: hasOperationalRole(actor, ["gerente"], args.unit)
        ? await reviewPreview(ctx, args.unit, args.order)
        : null,
      plans: settings?.plans ?? defaultCreditPlans,
      contracts: contracts.filter((c) => c.active),
      canConfigure: hasOperationalRole(actor, ["gerente"], args.unit),
      cancelled: source.cancelled,
      canGrant:
        !source.cancelled &&
        !source.credit?.startedAt &&
        !record?.saleId &&
        !record?.issue &&
        source.baseTotalCents > netReceived(record),
      canCloseConsumption: Boolean(
        source.credit &&
        !source.credit.needsReview &&
        source.comanda?.state === "fechamento" &&
        !source.comanda.released &&
        source.ready &&
        (record?.served || source.service),
      ),
    };
  },
});
export const review = mutation({
  args: {
    ...scope,
    order: basketOrder,
    expectedVersion: v.number(),
    expectedCreditVersion: v.number(),
    fingerprint: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (!hasOperationalRole(actor, ["gerente"], args.unit))
      throw new ConvexError("client_forbidden");
    const source = await financialSource(ctx, args.unit, args.order),
      record = await financialRecord(ctx, args.unit, args.order),
      change = await changeSource(ctx, args.unit, args.order);
    const preview = await reviewPreview(ctx, args.unit, args.order);
    if (
      !source.credit ||
      !preview ||
      source.credit.version !== args.expectedCreditVersion ||
      (record?.version ?? 0) !== args.expectedVersion ||
      change.fingerprint !== args.fingerprint
    )
      throw new ConvexError("credit_conflict");
    const before = (await ctx.db.get(source.credit.id))!;
    await ctx.db.patch(before._id, {
      principalCents: preview.principalCents,
      sourceTotalCents: source.baseTotalCents,
      version: before.version + 1,
      fingerprint: change.fingerprint,
      ...(source.credit.startedAt
        ? { startedAt: source.credit.startedAt }
        : {}),
    });
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: before.clientId,
      order: args.order,
      kind: "credit_reviewed",
      actorId: actor._id,
      actorName: actor.name,
      at: Date.now(),
      detail: JSON.stringify({
        before: {
          principalCents: before.principalCents,
          sourceTotalCents: before.sourceTotalCents,
        },
        after: preview,
        plan: before.plan,
        receivedCents: netReceived(record),
      }),
    });
    return before.version + 1;
  },
});
export const grant = mutation({
  args: {
    ...scope,
    order: basketOrder,
    key: v.union(v.literal("15"), v.literal("30"), v.literal("2x")),
    contractId: v.optional(v.id("publicSupplyContracts")),
    expectedContractVersion: v.optional(v.number()),
    planFingerprint: v.string(),
    expectedVersion: v.number(),
    expectedCreditVersion: v.number(),
    fingerprint: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    const identity = await customerForOrder(ctx, args.unit, args.order);
    if (!identity.id) throw new ConvexError("credit_client_required");
    await requireCreditClient(ctx, args.unit, identity.id);
    const source = await financialSource(ctx, args.unit, args.order),
      change = await changeSource(ctx, args.unit, args.order),
      record = await financialRecord(ctx, args.unit, args.order);
    if (
      source.cancelled ||
      record?.saleId ||
      record?.issue ||
      source.credit?.startedAt ||
      (record?.version ?? 0) !== args.expectedVersion ||
      (source.credit?.version ?? 0) !== args.expectedCreditVersion ||
      change.fingerprint !== args.fingerprint
    )
      throw new ConvexError("credit_conflict");
    const settings = await ctx.db
      .query("customerCreditSettings")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", identity.id!),
      )
      .unique();
    let plan = (settings?.plans ?? defaultCreditPlans).find(
      (p) => p.key === args.key,
    )!;
    if (!args.contractId && creditPlanSignature(plan) !== args.planFingerprint)
      throw new ConvexError("credit_conflict");
    if (plan.monthlyRateBps && !args.contractId) {
      const account = plan.interestAccountId
        ? await ctx.db.get(plan.interestAccountId)
        : null;
      if (!account?.active || account.kind !== "revenue")
        throw new ConvexError("credit_interest_account_required");
    }
    if (args.contractId) {
      const contract = await ctx.db.get(args.contractId);
      if (contract?.version !== args.expectedContractVersion)
        throw new ConvexError("credit_conflict");
      const today = new Date(Date.now() - 4 * 3600000)
        .toISOString()
        .slice(0, 10);
      if (
        !contract ||
        contract.unit !== args.unit ||
        contract.clientId !== identity.id ||
        !contract.active ||
        today < contract.startsOn ||
        today > contract.endsOn
      )
        throw new ConvexError("credit_contract_unavailable");
      plan = {
        key: "30",
        offsets: [contract.dueDays],
        interestCents: 0,
        calculation: "none",
        monthlyRateBps: 0,
      };
      const assigned = await ctx.db
        .query("orderCreditTerms")
        .withIndex("by_contract", (q) => q.eq("contractId", contract._id))
        .collect();
      if (
        assigned
          .filter((a) => a.orderKey !== dispatchKey(args.order))
          .reduce(
            (n, a) => n + (a.sourceTotalCents ?? a.principalCents),
            source.baseTotalCents,
          ) > contract.limitCents
      )
        throw new ConvexError("credit_contract_limit");
    }
    const principalCents = source.baseTotalCents - netReceived(record);
    if (principalCents <= 0) throw new ConvexError("credit_invalid_amount");
    creditInstallments(principalCents, plan);
    const value = {
      unit: args.unit,
      clientId: identity.id,
      order: args.order,
      orderKey: dispatchKey(args.order),
      version: (source.credit?.version ?? 0) + 1,
      plan,
      principalCents,
      sourceTotalCents: source.baseTotalCents,
      receivedAtGrantCents: netReceived(record),
      fingerprint: change.fingerprint,
      grantedBy: actor._id,
      grantedName: actor.name,
      grantedAt: Date.now(),
      ...(args.contractId ? { contractId: args.contractId } : {}),
    };
    if (source.credit) await ctx.db.replace(source.credit.id, value);
    else await ctx.db.insert("orderCreditTerms", value);
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: identity.id,
      order: args.order,
      kind: "credit_granted",
      actorId: actor._id,
      actorName: actor.name,
      at: value.grantedAt,
      detail: JSON.stringify(value),
    });
    return value.version;
  },
});
export const closeConsumption = mutation({
  args: { ...scope, order: basketOrder, expectedCreditVersion: v.number() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    const source = await financialSource(ctx, args.unit, args.order),
      record = await financialRecord(ctx, args.unit, args.order);
    if (
      !source.credit ||
      source.credit.needsReview ||
      source.credit.version !== args.expectedCreditVersion ||
      !source.comanda ||
      args.order.kind !== "presencial" ||
      source.comanda.state !== "fechamento" ||
      !source.ready ||
      !(record?.served || source.service)
    )
      throw new ConvexError("credit_conflict");
    if (source.comanda.released) return;
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    await ctx.db.patch(source.comanda.id, {
      released: fact,
      version: source.comanda.version + 1,
    });
    await ctx.db.patch(args.order.pedidoId, {
      status: "entregue",
      dataFechamento: new Date(fact.at).toISOString(),
    });
    await syncFinancialCompletion(ctx, args.unit, args.order, fact);
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: source.credit.clientId,
      order: args.order,
      kind: "consumption_closed_on_credit",
      actorId: actor._id,
      actorName: actor.name,
      at: fact.at,
      detail: JSON.stringify({
        totalCents: source.totalCents,
        balanceCents: source.totalCents - netReceived(record),
      }),
    });
  },
});
