import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { authorize } from "../operations/finance";
import { hasOperationalRole } from "../auth/rolePermissions";
import { financialSource, financialRecord } from "../operations/financeHelpers";
import { changeSource } from "../operations/changesHelpers";
import { netReceived } from "../operations/financeContracts";
import { dispatchForOrder } from "../operations/dispatchContracts";
import { requireCreditClient } from "./credit";
import { validMoney } from "./receivableModel";
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(v.literal("atendimento"), v.literal("caixa")),
};
function date(value: string) {
  const parsed = Date.parse(value + "T12:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(parsed) ||
    new Date(parsed).toISOString().slice(0, 10) !== value
  )
    throw new ConvexError("credit_invalid_date");
  return value;
}
export const save = mutation({
  args: {
    ...scope,
    id: v.optional(v.id("publicSupplyContracts")),
    expectedVersion: v.number(),
    clientId: v.id("clientRegistrations"),
    reference: v.string(),
    organization: v.string(),
    document: v.string(),
    startsOn: v.string(),
    endsOn: v.string(),
    limitCents: v.number(),
    dueDays: v.number(),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!hasOperationalRole(actor, ["gerente"], args.unit))
      throw new ConvexError("client_forbidden");
    await requireCreditClient(ctx, args.unit, args.clientId);
    const reference = args.reference.trim(),
      organization = args.organization.trim(),
      document = args.document.replace(/\D/g, "");
    if (
      !reference ||
      reference.length > 120 ||
      !organization ||
      organization.length > 200 ||
      document.length !== 14 ||
      date(args.startsOn) > date(args.endsOn) ||
      validMoney(args.limitCents) <= 0 ||
      !Number.isSafeInteger(args.dueDays) ||
      args.dueDays < 1 ||
      args.dueDays > 36500
    )
      throw new ConvexError("credit_invalid_contract");
    const old = args.id ? await ctx.db.get(args.id) : null;
    if (
      (args.id &&
        (!old || old.unit !== args.unit || old.clientId !== args.clientId)) ||
      (old?.version ?? 0) !== args.expectedVersion
    )
      throw new ConvexError("credit_conflict");
    if (old) {
      const linked = await ctx.db
        .query("orderCreditTerms")
        .withIndex("by_contract", (q) => q.eq("contractId", old._id))
        .collect();
      if (
        linked.reduce(
          (n, d) => n + (d.sourceTotalCents ?? d.principalCents),
          0,
        ) > args.limitCents
      )
        throw new ConvexError("credit_contract_limit");
    }
    const now = Date.now();
    const value = {
      unit: args.unit,
      clientId: args.clientId,
      version: (old?.version ?? 0) + 1,
      reference,
      organization,
      document,
      startsOn: args.startsOn,
      endsOn: args.endsOn,
      limitCents: args.limitCents,
      dueDays: args.dueDays,
      active: args.active,
      createdBy: old?.createdBy ?? actor._id,
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    };
    const id = old
      ? (await ctx.db.patch(old._id, value), old._id)
      : await ctx.db.insert("publicSupplyContracts", value);
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: args.clientId,
      kind: "public_contract_saved",
      actorId: actor._id,
      actorName: actor.name,
      at: now,
      detail: JSON.stringify({ id, before: old, after: value }),
    });
    return id;
  },
});
export const detail = query({
  args: { ...scope, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const client = await requireCreditClient(ctx, args.unit, args.clientId);
    const rows = await ctx.db
      .query("publicSupplyContracts")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", args.clientId),
      )
      .collect();
    const contracts = [];
    for (const row of rows) {
      const invoices = await ctx.db
        .query("publicSupplyInvoices")
        .withIndex("by_contract", (q) => q.eq("contractId", row._id))
        .collect();
      const terms = await ctx.db
        .query("orderCreditTerms")
        .withIndex("by_contract", (q) => q.eq("contractId", row._id))
        .collect();
      const deliveries = [];
      for (const term of terms) {
        const source = await financialSource(ctx, args.unit, term.order),
          record = await financialRecord(ctx, args.unit, term.order);
        const dispatch = source.delivery
          ? await dispatchForOrder(ctx, args.unit, term.order)
          : null;
        const native =
          term.order.kind === "presencial"
            ? await ctx.db.get(term.order.pedidoId)
            : null;
        const closedAt =
          native?.dataFechamento &&
          (native.status === "entregue" || source.comanda?.released)
            ? Date.parse(native.dataFechamento)
            : undefined;
        const deliveredAt = source.delivery
          ? dispatch?.delivered?.at
          : (record?.served?.at ?? source.service?.at ?? closedAt);
        const snapshot = await changeSource(ctx, args.unit, term.order);
        const invoice = invoices.find((i) =>
          i.deliveries.some((d) => d.orderKey === term.orderKey),
        );
        deliveries.push({
          order: term.order,
          key: term.orderKey,
          number: source.number,
          totalCents: source.totalCents,
          receivedCents: netReceived(record),
          deliveredAt: deliveredAt ?? null,
          cancelled: source.cancelled,
          fingerprint: snapshot.fingerprint,
          invoiceId: invoice?._id ?? null,
          items: snapshot.items.map((i) => ({
            name: i.name,
            quantity: i.quantity,
          })),
        });
      }
      const deliveredCents = deliveries
          .filter((d) => d.deliveredAt && !d.cancelled)
          .reduce((s, d) => s + d.totalCents, 0),
        invoicedCents = invoices.reduce((s, i) => s + i.totalCents, 0),
        receivedCents = deliveries.reduce((s, d) => s + d.receivedCents, 0);
      contracts.push({
        ...row,
        invoices,
        deliveries,
        deliveredCents,
        invoicedCents,
        receivedCents,
        uninvoicedCents: deliveredCents - invoicedCents,
        balanceCents: deliveredCents - receivedCents,
      });
    }
    return {
      name: client.name,
      canConfigure: hasOperationalRole(actor, ["gerente"], args.unit),
      canInvoice: hasOperationalRole(actor, ["gerente", "caixa"], args.unit),
      contracts,
    };
  },
});
export const invoice = mutation({
  args: {
    ...scope,
    contractId: v.id("publicSupplyContracts"),
    month: v.string(),
    reference: v.string(),
    issuedOn: v.string(),
    dueOn: v.string(),
    deliveries: v.array(
      v.object({ orderKey: v.string(), fingerprint: v.string() }),
    ),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!hasOperationalRole(actor, ["gerente", "caixa"], args.unit))
      throw new ConvexError("client_forbidden");
    const contract = await ctx.db.get(args.contractId);
    if (!contract || contract.unit !== args.unit)
      throw new ConvexError("credit_contract_unavailable");
    const invoices = await ctx.db
      .query("publicSupplyInvoices")
      .withIndex("by_contract", (q) => q.eq("contractId", contract._id))
      .collect();
    const old = invoices.find((i) => i.operationId === args.operationId);
    const request = JSON.stringify([
      args.month,
      args.reference.trim(),
      args.issuedOn,
      args.dueOn,
      args.deliveries,
    ]);
    if (old) {
      if (old.requestFingerprint !== request)
        throw new ConvexError("credit_conflict");
      return old._id;
    }
    if (
      contract.version !== args.expectedVersion ||
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month) ||
      !args.reference.trim() ||
      args.reference.length > 120 ||
      date(args.dueOn) < date(args.issuedOn) ||
      !args.deliveries.length ||
      new Set(args.deliveries.map((d) => d.orderKey)).size !==
        args.deliveries.length
    )
      throw new ConvexError("credit_invalid_invoice");
    const terms = await ctx.db
      .query("orderCreditTerms")
      .withIndex("by_contract", (q) => q.eq("contractId", contract._id))
      .collect();
    const deliveries = [];
    for (const selected of args.deliveries) {
      const term = terms.find((t) => t.orderKey === selected.orderKey);
      if (
        !term ||
        invoices.some((i) =>
          i.deliveries.some((d) => d.orderKey === selected.orderKey),
        )
      )
        throw new ConvexError("credit_invoice_duplicate");
      const source = await financialSource(ctx, args.unit, term.order),
        record = await financialRecord(ctx, args.unit, term.order),
        snapshot = await changeSource(ctx, args.unit, term.order);
      const dispatch = source.delivery
        ? await dispatchForOrder(ctx, args.unit, term.order)
        : null;
      const native =
        term.order.kind === "presencial"
          ? await ctx.db.get(term.order.pedidoId)
          : null;
      const at = source.delivery
        ? dispatch?.delivered?.at
        : (record?.served?.at ??
          source.service?.at ??
          (native?.status === "entregue" && native.dataFechamento
            ? Date.parse(native.dataFechamento)
            : undefined));
      if (
        source.cancelled ||
        !at ||
        new Date(at - 4 * 3600000).toISOString().slice(0, 7) !== args.month ||
        snapshot.fingerprint !== selected.fingerprint ||
        source.credit?.needsReview
      )
        throw new ConvexError("credit_invoice_delivery_conflict");
      deliveries.push({
        order: term.order,
        orderKey: term.orderKey,
        amountCents: source.totalCents,
        fingerprint: snapshot.fingerprint,
      });
    }
    const totalCents = deliveries.reduce((s, d) => s + d.amountCents, 0);
    const id = await ctx.db.insert("publicSupplyInvoices", {
      unit: args.unit,
      contractId: contract._id,
      month: args.month,
      version: 1,
      reference: args.reference.trim(),
      issuedOn: args.issuedOn,
      dueOn: args.dueOn,
      deliveries,
      totalCents,
      actorId: actor._id,
      at: Date.now(),
      operationId: args.operationId,
      requestFingerprint: request,
    });
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: contract.clientId,
      kind: "public_monthly_invoice",
      actorId: actor._id,
      actorName: actor.name,
      at: Date.now(),
      detail: JSON.stringify({
        invoiceId: id,
        month: args.month,
        reference: args.reference.trim(),
        totalCents,
        dueOn: args.dueOn,
      }),
    });
    for (const delivery of deliveries)
      await ctx.db.insert("clientFinanceEvents", {
        unit: args.unit,
        clientId: contract.clientId,
        order: delivery.order,
        kind: "public_delivery_invoiced",
        actorId: actor._id,
        actorName: actor.name,
        at: Date.now(),
        detail: JSON.stringify({
          invoiceId: id,
          month: args.month,
          reference: args.reference.trim(),
          amountCents: delivery.amountCents,
          dueOn: args.dueOn,
        }),
      });
    return id;
  },
});
