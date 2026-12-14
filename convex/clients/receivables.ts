import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { basketOrder, type BasketOrder } from "../operations/basketContracts";
import { authorize, changeFinancialRecord } from "../operations/finance";
import { financialRecord, financialSource } from "../operations/financeHelpers";
import { dispatchKey } from "../operations/dispatchContracts";
import { netReceived, paymentInput } from "../operations/financeContracts";
import { itemPaymentContext } from "../operations/itemPaymentModel";
import { dineInDigest } from "../operations/dineInAccess";
import { createAgendaTask } from "../agenda/operational";
import { customerForOrder } from "./orderCustomer";
import { requireCreditClient } from "./credit";
import { receivableAllocation } from "./creditContracts";
import {
  oldestAccounts,
  requireAllocation,
  validateItemAllocation,
  validMoney,
} from "./receivableModel";
import type { Id } from "../_generated/dataModel";
import { paginationOptsValidator } from "convex/server";
import { customerSource } from "../operations/orderCardHelpers";
import { attendancePrintSnapshot } from "../operations/attendancePrintHelpers";
import { formatClientCode } from "./contracts";
import { readServiceJourney } from "../operations/serviceJourney";
import {
  inReceivablePeriod,
  periodBounds,
  receivableTotals,
} from "./receivableReportModel";
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(v.literal("atendimento"), v.literal("caixa")),
};
export async function clientAccounts(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  clientId: Id<"clientRegistrations">,
) {
  if (unit !== "matriz") throw new ConvexError("client_forbidden");
  await requireCreditClient(ctx, unit, clientId);
  const native = await ctx.db
    .query("pedidos")
    .withIndex("by_registered_client", (q) =>
      q.eq("unit", unit).eq("clientRegistrationId", clientId),
    )
    .collect();
  const catalog = await ctx.db
    .query("catalogOrderRequests")
    .withIndex("by_client", (q) =>
      q.eq("unit", unit).eq("registrationId", clientId),
    )
    .collect();
  const orders: Array<{ order: BasketOrder; openedAt: number }> = [
    ...native
      .filter(
        (o) =>
          o.statusEntidade === "ativo" &&
          o.status !== "cancelado" &&
          !o.adjustmentCancelled &&
          o.totalLiquido > 0,
      )
      .map((o) => ({
        order: { kind: "presencial" as const, pedidoId: o._id },
        openedAt: Date.parse(o.dataAbertura),
      })),
    ...catalog
      .filter((o) => o.attendanceState === "aceito" && !o.cancelled)
      .map((o) => ({
        order: { kind: "catalog" as const, requestId: o._id },
        openedAt: o.submittedAt,
      })),
  ];
  const accounts = [];
  for (const entry of orders) {
    const source = await financialSource(ctx, unit, entry.order),
      record = await financialRecord(ctx, unit, entry.order);
    const balance = source.totalCents - netReceived(record);
    if (balance <= 0 || source.cancelled) continue;
    const payment = await itemPaymentContext(ctx, unit, entry.order);
    const customer = await customerSource(ctx, unit, entry.order);
    const lines = payment.lines.map((l) => ({
      key: l.key,
      name: l.name,
      quantity: l.quantity,
      totalCents: l.totalCents,
      paidCents: l.paidCents ?? 0,
      remainingCents: Math.max(0, l.totalCents - (l.paidCents ?? 0)),
    }));
    const parts =
      source.credit && !source.credit.needsReview
        ? source.credit.installments.filter((p) => p.remainingCents > 0)
        : [];
    const coherent =
      parts.length > 0 &&
      parts.reduce((n, p) => n + p.remainingCents, 0) === balance;
    for (const part of coherent
      ? parts
      : [
          {
            number: 0,
            remainingCents: balance,
            totalCents: source.totalCents,
            appliedCents: netReceived(record),
            dueAt: null,
          },
        ])
      accounts.push({
        key: dispatchKey(entry.order) + (part.number ? `/${part.number}` : ""),
        orderKey: dispatchKey(entry.order),
        order: entry.order,
        number: source.number,
        installment: part.number,
        balanceCents: part.remainingCents,
        dueAt: part.dueAt,
        purchasedAt: Number.isFinite(entry.openedAt) ? entry.openedAt : null,
        seller: customer?.attendant ?? null,
        amountCents: part.totalCents,
        appliedCents: part.appliedCents,
        openedAt: Number.isFinite(entry.openedAt) ? entry.openedAt : 0,
        totalCents: source.totalCents,
        receivedCents: netReceived(record),
        version: record?.version ?? 0,
        fingerprint: payment.fingerprint,
        lines,
        blocked: Boolean(
          payment.blocked ||
          payment.needsReview ||
          record?.finalized ||
          source.credit?.needsReview,
        ),
        awaitingInvoice: Boolean(
          source.credit?.contractId && !source.credit.startedAt,
        ),
      });
  }
  return oldestAccounts(accounts);
}
export async function attentionOverdueAccounts(ctx: QueryCtx, unit: string, now: number) {
  if (unit !== "matriz") return [];
  const terms = await ctx.db.query("orderCreditTerms")
    .withIndex("by_unit_started", q => q.eq("unit", unit).gte("startedAt", 0).lte("startedAt", now))
    .collect();
  const clients = new Set(terms.map(row => row.clientId));
  const overdue = [];
  for (const id of clients) {
    const client = await ctx.db.get(id);
    if (!client || client.unit !== unit || client.kind === "general") continue;
    for (const account of await clientAccounts(ctx, unit, id)) {
      if (account.dueAt === null || account.dueAt >= now) continue;
      overdue.push({ clientId: id, client: client.name, account });
    }
  }
  return overdue;
}

export const list = query({
  args: { ...scope, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const client = await requireCreditClient(ctx, args.unit, args.clientId),
      accounts = await clientAccounts(ctx, args.unit, args.clientId);
    const history = await ctx.db
      .query("clientFinanceEvents")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", args.clientId),
      )
      .order("desc")
      .take(100);
    const now = Date.now();
    return {
      name: client.name,
      code: formatClientCode(client.code),
      addresses: client.addresses,
      accounts,
      balanceCents: accounts.reduce((n, a) => n + a.balanceCents, 0),
      overdueCents: accounts
        .filter((a) => a.dueAt !== null && a.dueAt < now)
        .reduce((n, a) => n + a.balanceCents, 0),
      history,
      serverNow: now,
    };
  },
});
export const lookupBalance = query({
  args: { ...scope, clientId: v.id("clientRegistrations") },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    const client = await ctx.db.get(args.clientId);
    if (!client || client.unit !== args.unit || client.kind === "general")
      return null;
    const accounts = await clientAccounts(ctx, args.unit, client._id);
    const { balanceCents, overdueCents } = receivableTotals(
      accounts,
      Date.now(),
    );
    return { balanceCents, overdueCents };
  },
});
export const general = query({
  args: {
    ...scope,
    basis: v.union(v.literal("purchase"), v.literal("due")),
    from: v.optional(v.string()),
    through: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, { ...args, mode: "caixa" });
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    periodBounds(args);
    const clients = await ctx.db
      .query("clientRegistrations")
      .withIndex("by_unit_code", (q) => q.eq("unit", args.unit))
      .paginate({
        ...args.paginationOpts,
        numItems: Math.min(15, Math.max(1, args.paginationOpts.numItems)),
      });
    const now = Date.now();
    const page = [];
    for (const client of clients.page) {
      if (client.kind === "general") continue;
      const accounts = (
        await clientAccounts(ctx, args.unit, client._id)
      ).filter((a) => inReceivablePeriod(a, args));
      if (accounts.length)
        page.push({
          clientId: client._id,
          name: client.name,
          code: formatClientCode(client.code),
          accounts,
          ...receivableTotals(accounts, now),
        });
    }
    return { ...clients, page, serverNow: now };
  },
});
export const detail = query({
  args: {
    ...scope,
    clientId: v.id("clientRegistrations"),
    accountKey: v.string(),
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const client = await requireCreditClient(ctx, args.unit, args.clientId);
    const account = (await clientAccounts(ctx, args.unit, args.clientId)).find(
      (a) => a.key === args.accountKey,
    );
    if (!account) return null;
    const snapshot = await attendancePrintSnapshot(ctx, {
      credential: args.credential,
      unit: args.unit,
      order: account.order,
    });
    const journey = await readServiceJourney(ctx, args.unit, account.order);
    return {
      account,
      client: { name: client.name, code: formatClientCode(client.code) },
      items: snapshot.items,
      payments: snapshot.payments,
      seller: snapshot.attendant,
      modality: snapshot.modality,
      orderTotals: {
        subtotalCents: snapshot.subtotalCents,
        discountCents: snapshot.source.discountCents,
        deliveryCents: snapshot.source.deliveryCents,
        interestCents: snapshot.interestCents ?? 0,
        totalCents: snapshot.source.totalCents,
        receivedCents: snapshot.receivedCents,
        balanceCents: snapshot.balanceCents,
      },
      journeyStage: journey?.stage ?? null,
    };
  },
});
export const notice = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const identity = await customerForOrder(ctx, args.unit, args.order);
    const client = identity.id ? await ctx.db.get(identity.id) : null;
    if (!client || client.kind === "general") return null;
    const accounts = await clientAccounts(ctx, args.unit, client._id);
    return {
      clientId: client._id,
      overdueCents: accounts
        .filter((a) => a.dueAt !== null && a.dueAt < Date.now())
        .reduce((n, a) => n + a.balanceCents, 0),
    };
  },
});
export const receive = mutation({
  args: {
    ...scope,
    clientId: v.id("clientRegistrations"),
    operationId: v.string(),
    allocations: v.array(receivableAllocation),
    payments: v.array(paymentInput),
    reason: v.string(),
    appointment: v.optional(
      v.object({
        kind: v.union(v.literal("store"), v.literal("collection")),
        date: v.string(),
        time: v.string(),
        responsibleId: v.id("operators"),
        address: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (!/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("receivable_invalid_operation");
    const client = await requireCreditClient(ctx, args.unit, args.clientId);
    const fingerprint = await dineInDigest(
      JSON.stringify({
        ...args,
        credential: undefined,
        operationId: undefined,
      }),
    );
    const old = await ctx.db
      .query("customerReceiptBatches")
      .withIndex("by_operation", (q) =>
        q.eq("actorId", actor._id).eq("operationId", args.operationId),
      )
      .unique();
    if (old) {
      if (old.fingerprint !== fingerprint || old.unit !== args.unit)
        throw new ConvexError("receivable_operation_conflict");
      return { id: old._id, replay: true };
    }
    const accounts = await clientAccounts(ctx, args.unit, client._id);
    if (!args.payments.length || args.payments.length > 8)
      throw new ConvexError("receivable_invalid_payment");
    for (const payment of args.payments) {
      if (validMoney(payment.amountCents ?? -1) <= 0 || payment.participantId)
        throw new ConvexError("receivable_invalid_payment");
      if (
        payment.method === "cash" &&
        validMoney(payment.tenderCents ?? -1) -
          validMoney(payment.changeCents ?? -1) !==
          payment.amountCents! + validMoney(payment.tipCents ?? 0)
      )
        throw new ConvexError("receivable_invalid_payment");
    }
    const amountCents = args.payments.reduce(
      (n, p) => n + validMoney(p.amountCents ?? -1),
      0,
    );
    const summary = requireAllocation(
      accounts,
      args.allocations.map((a) => ({ key: a.key, amountCents: a.amountCents })),
      amountCents,
      args.reason,
    );
    const grouped = new Map<
      string,
      {
        order: BasketOrder;
        amountCents: number;
        version: number;
        fingerprint: string;
        items: Array<{ key: string; amountCents: number }>;
      }
    >();
    for (const allocation of args.allocations) {
      const account = accounts.find((a) => a.key === allocation.key);
      if (
        !account ||
        allocation.amountCents <= 0 ||
        account.blocked ||
        account.version !== allocation.expectedVersion ||
        account.fingerprint !== allocation.fingerprint ||
        dispatchKey(allocation.order) !== account.orderKey
      )
        throw new ConvexError("receivable_conflict");
      const group = grouped.get(account.orderKey) ?? {
        order: account.order,
        amountCents: 0,
        version: account.version,
        fingerprint: account.fingerprint,
        items: [],
      };
      group.amountCents += allocation.amountCents;
      for (const item of allocation.items) {
        const prior = group.items.find((i) => i.key === item.key);
        if (prior) prior.amountCents += item.amountCents;
        else group.items.push({ ...item });
      }
      grouped.set(account.orderKey, group);
    }
    for (const [key, group] of grouped)
      if (group.items.length)
        validateItemAllocation(
          accounts.find((a) => a.orderKey === key)!.lines,
          group.items,
          group.amountCents,
        );
    const paymentRemaining = args.payments.map((p) =>
      validMoney(p.amountCents ?? -1),
    );
    for (const [key, group] of grouped) {
      let due = group.amountCents,
        version = group.version;
      const initial = await financialRecord(ctx, args.unit, group.order);
      if (initial?.tableSplit)
        throw new ConvexError("receivable_table_split_review_required");
      for (const [i, payment] of args.payments.entries()) {
        const cents = Math.min(due, paymentRemaining[i]);
        if (!cents) continue;
        const lastPart = cents === paymentRemaining[i];
        const tipCents = lastPart ? (payment.tipCents ?? 0) : 0;
        const changeCents = lastPart ? (payment.changeCents ?? 0) : 0;
        const chunk = {
          ...payment,
          amountCents: cents,
          ...(payment.method === "cash"
            ? {
                tenderCents: cents + tipCents + changeCents,
                changeCents,
                tipCents,
              }
            : {}),
        };
        const current = await financialRecord(ctx, args.unit, group.order);
        const result = await changeFinancialRecord(
          ctx,
          {
            ...scopeFor(args),
            order: group.order,
            operationId: args.operationId,
            expectedVersion: version,
            action: current?.receipt ? "receive_supplement" : "receive",
            payment: chunk,
            note: args.reason.trim(),
          },
          false,
        );
        version = result.version;
        due -= cents;
        paymentRemaining[i] -= cents;
      }
      if (due) throw new ConvexError("receivable_distribution_required");
      if (group.items.length) {
        const data = accounts.find((a) => a.orderKey === key)!;
        await ctx.db.insert("orderItemSettlements", {
          unit: args.unit,
          orderKey: key,
          actorId: actor._id,
          operationId: await dineInDigest(`${args.operationId}:${key}`),
          fingerprint,
          fromVersion: group.version,
          throughVersion: version,
          receivedCents: group.amountCents,
          creditCents: 0,
          items: group.items.map((i) => {
            const line = data.lines.find((l) => l.key === i.key)!;
            return {
              key: i.key,
              name: line.name,
              quantity: 0,
              valueOnly: true,
              amountCents: i.amountCents,
              lineQuantity: line.quantity,
              lineCents: line.totalCents,
            };
          }),
          fact: {
            actor: {
              operatorId: actor._id,
              name: actor.name,
              role: actor.role,
            },
            at: Date.now(),
          },
        });
      }
      await ctx.db.insert("clientFinanceEvents", {
        unit: args.unit,
        clientId: client._id,
        order: group.order,
        kind:
          summary.debtAfterCents > 0
            ? "customer_partial_received"
            : "customer_debt_paid",
        actorId: actor._id,
        actorName: actor.name,
        at: Date.now(),
        detail: JSON.stringify({
          amountCents: group.amountCents,
          items: group.items.map((item) => ({
            ...item,
            name:
              accounts
                .find((a) => a.orderKey === key)
                ?.lines.find((line) => line.key === item.key)?.name ??
              "Item do pedido",
          })),
          reason: args.reason.trim(),
          batch: args.operationId,
          orderNumber: accounts.find((a) => a.orderKey === key)?.number,
          fromVersion: group.version,
          throughVersion: version,
          remainingCustomerCents: summary.debtAfterCents,
          appointment: args.appointment ?? null,
        }),
      });
    }
    if (paymentRemaining.some((n) => n !== 0))
      throw new ConvexError("receivable_distribution_required");
    let agendaId;
    if (args.appointment) {
      if (
        summary.debtAfterCents <= 0 ||
        !args.appointment.time ||
        (args.appointment.kind === "collection" &&
          args.appointment.address.trim().length < 3)
      )
        throw new ConvexError("receivable_invalid_appointment");
      const a = args.appointment;
      agendaId = await createAgendaTask(
        ctx,
        {
          credential: args.credential,
          unit: args.unit,
          titulo:
            `${a.kind === "collection" ? "Cobrar" : "Receber na padaria"} ${client.name} · R$ ${(summary.debtAfterCents / 100).toFixed(2).replace(".", ",")}`.slice(
              0,
              300,
            ),
          dataReferencia: a.date,
          horario: a.time,
          responsavelId: a.responsibleId,
          prioridade: "attention",
          operationId: args.operationId,
        },
        {
          kind: "client_collection",
          id: client._id,
          description: `${a.kind === "collection" ? a.address.trim() : "Cliente comparecerá à padaria"}\n${args.reason.trim()}`,
        },
      );
    }
    const id = await ctx.db.insert("customerReceiptBatches", {
      unit: args.unit,
      clientId: client._id,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
      at: Date.now(),
      amountCents,
      reason: args.reason.trim(),
      allocations: args.allocations,
      ...(agendaId ? { agendaId } : {}),
    });
    return { id, replay: false };
  },
});
function scopeFor(args: {
  credential: string;
  unit: string;
  mode: "atendimento" | "caixa";
}) {
  return { credential: args.credential, unit: args.unit, mode: args.mode };
}
export const orderHistory = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    mode: v.union(
      v.literal("atendimento"),
      v.literal("caixa"),
      v.literal("delivery"),
    ),
    order: basketOrder,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const identity = await customerForOrder(ctx, args.unit, args.order);
    if (!identity.id) return [];
    const entries = await ctx.db
      .query("clientFinanceEvents")
      .withIndex("by_client", (q) =>
        q.eq("unit", args.unit).eq("clientId", identity.id!),
      )
      .order("desc")
      .collect();
    return entries.filter(
      (e) => e.order && dispatchKey(e.order) === dispatchKey(args.order),
    );
  },
});
