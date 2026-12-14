import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { netReceived } from "./financeContracts";
import { effectiveReceipt } from "./changesHelpers";
import { cancellationRecord } from "./cancellations";

type Context = QueryCtx | MutationCtx;
type Financial = Doc<"orderFinancialRecords">;

export function refundStage(record: Financial | null, totalCents: number) {
  if (!record?.adjustmentVersion || !record.receipt) return null;
  const due = netReceived(record) - totalCents;
  if (due > 0) return { stage: "refund" as const, amountCents: due };
  const refunds = record.refunds ?? [];
  const offset =
    record.refundNotice?.refundOffset ?? Math.max(0, refunds.length - 1);
  if (
    due === 0 &&
    record.state === "pending" &&
    refunds.length > offset &&
    (!record.checked || record.checked.differenceCents !== 0)
  )
    return {
      stage: "check" as const,
      amountCents: refunds
        .slice(offset)
        .reduce((sum, row) => sum + row.amountCents, 0),
    };
  return null;
}

export function nextRefundNotice(
  record: Financial,
  change: Doc<"orderChanges">,
  totalCents: number,
  previousCents: number,
) {
  if (
    totalCents >= previousCents ||
    !record.receipt ||
    netReceived(record) <= totalCents
  )
    return record.refundNotice;
  const open = record.state === "pending" ? record.refundNotice : undefined;
  return {
    changes: [...new Set([...(open?.changes ?? []), change._id])],
    refundOffset: open?.refundOffset ?? record.refunds?.length ?? 0,
  };
}

export async function refundOrderInfo(ctx: Context, record: Financial) {
  if (record.order.kind === "catalog") {
    const row = await ctx.db.get(record.order.requestId);
    if (!row || row.unit !== record.unit) return null;
    const receipt = effectiveReceipt(row);
    return {
      number: receipt.protocol,
      customer: row.contact.name,
      totalCents: receipt.totalCents,
    };
  }
  const row = await ctx.db.get(record.order.pedidoId);
  return row?.unit === record.unit
    ? {
        number: `#${row.numero}`,
        customer: row.clienteNomeSnapshot ?? "Consumidor final",
        totalCents: Math.round(row.totalLiquido * 100),
      }
    : null;
}

function parseFinancial(text: string): Financial | null {
  try {
    const parsed = JSON.parse(text);
    const financial = parsed?.finance ?? parsed;
    if (
      !financial ||
      !Number.isSafeInteger(financial.version) ||
      !financial._id ||
      (financial.receipt &&
        !Number.isSafeInteger(financial.receipt.amountCents)) ||
      [financial.refunds, financial.supplements].some(
        (rows) =>
          rows !== undefined &&
          (!Array.isArray(rows) ||
            rows.some((row) => !Number.isSafeInteger(row?.amountCents))),
      )
    )
      return null;
    return financial as Financial;
  } catch {
    return null;
  }
}

export async function refundCauses(ctx: Context, record: Financial) {
  if (record.unit !== "matriz") return [] as Doc<"orderChanges">[];
  if (record.refundNotice) {
    const rows = await Promise.all(
      record.refundNotice.changes.map((id) => ctx.db.get(id)),
    );
    return rows.filter((row): row is Doc<"orderChanges"> =>
      Boolean(
        row &&
        row.unit === record.unit &&
        row.orderKey === record.orderKey &&
        row.state === "approved" &&
        row.totalCents < row.previousTotalCents,
      ),
    );
  }
  // Legacy records use their actual successful check/version, never an inferred approver.
  const events = await ctx.db
    .query("orderFinancialEvents")
    .withIndex("by_order_version", (q) =>
      q.eq("unit", record.unit).eq("orderKey", record.orderKey),
    )
    .filter((q) => q.eq(q.field("action"), "check"))
    .order("desc")
    .collect();
  const previousCheck = events.find((event) => {
    const after = parseFinancial(event.after);
    return (
      event.version <= record.version &&
      after?.checked?.differenceCents === 0 &&
      after.state !== "pending"
    );
  });
  const rows = await ctx.db
    .query("orderChanges")
    .withIndex("by_order", (q) =>
      q.eq("unit", "matriz").eq("orderKey", record.orderKey),
    )
    .filter((q) => q.eq(q.field("state"), "approved"))
    .collect();
  return rows.filter((row) => {
    const before = parseFinancial(row.before);
    return (
      row.totalCents < row.previousTotalCents &&
      before?._id === record._id &&
      before.version >= (previousCheck?.version ?? 0) &&
      netReceived(before) > row.totalCents
    );
  });
}

export async function linkRefundCompletion(
  ctx: MutationCtx,
  record: Financial,
  after: Financial,
  totalCents: number,
  eventId: Id<"orderFinancialEvents">,
) {
  if (
    after.checked?.differenceCents !== 0 ||
    netReceived(after) !== totalCents ||
    !refundStage(record, totalCents)
  )
    return;
  const refunds = after.refunds ?? [];
  const offset =
    record.refundNotice?.refundOffset ?? Math.max(0, refunds.length - 1);
  if (refunds.length <= offset) return;
  const causes = await refundCauses(ctx, record);
  for (const change of causes)
    if (!change.refundCompletion)
      await ctx.db.patch(change._id, { refundCompletion: { eventId } });
  const checker = after.checked.fact.actor.operatorId;
  if (causes.some((change) => isRefundRecipient(change, checker))) {
    const key = `refund-result:${eventId}`;
    const existing = await ctx.db
      .query("administrativeReceipts")
      .withIndex("by_unit_key", (q) => q.eq("unit", record.unit).eq("key", key))
      .filter((q) => q.eq(q.field("operatorId"), checker))
      .first();
    if (!existing)
      await ctx.db.insert("administrativeReceipts", {
        unit: record.unit,
        operatorId: checker,
        key,
        fingerprint: `completed:${eventId}`,
        acknowledgedAt: new Date(after.checked.fact.at).toISOString(),
        assumed: false,
        response: "",
        responseAt: "",
        archived: false,
      });
  }
}

export async function refundResult(ctx: Context, change: Doc<"orderChanges">) {
  if (!change.refundCompletion || change.state !== "approved") return null;
  const event = await ctx.db.get(change.refundCompletion.eventId);
  if (
    !event ||
    event.unit !== change.unit ||
    event.orderKey !== change.orderKey ||
    event.action !== "check"
  )
    return null;
  const after = parseFinancial(event.after);
  if (!after || after.checked?.differenceCents !== 0) return null;
  const refunds = after.refunds ?? [];
  const offset =
    after.refundNotice?.refundOffset ?? Math.max(0, refunds.length - 1);
  const rows = refunds.slice(offset);
  if (!rows.length) return null;
  const original = cancellationRecord(change);
  return {
    eventId: event._id,
    recordId: after._id,
    changeId: change._id,
    number: original.number,
    customer: original.customer,
    amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0),
    refunds: rows,
    checked: after.checked.fact,
  };
}

export async function refundHistoryChange(
  ctx: Context,
  change: Doc<"orderChanges">,
): Promise<
  Doc<"orderChanges"> & {
    refundResult?: NonNullable<Awaited<ReturnType<typeof refundResult>>>;
  }
> {
  const result = await refundResult(ctx, change);
  return { ...change, ...(result ? { refundResult: result } : {}) };
}

export function isRefundRecipient(
  change: Doc<"orderChanges">,
  actorId: Id<"operators">,
) {
  return (
    change.requested.actor.operatorId === actorId ||
    change.decided?.actor.operatorId === actorId ||
    change.cancellationRouting?.responsible.operatorId === actorId
  );
}

export async function ownRefundChanges(
  ctx: Context,
  unit: string,
  actorId: Id<"operators">,
) {
  if (unit !== "matriz") return [] as Doc<"orderChanges">[];
  const rows = await Promise.all([
    ctx.db
      .query("orderChanges")
      .withIndex("by_requester", (q) =>
        q.eq("unit", unit).eq("requested.actor.operatorId", actorId),
      )
      .filter((q) => q.neq(q.field("refundCompletion"), undefined))
      .collect(),
    ctx.db
      .query("orderChanges")
      .withIndex("by_decider", (q) =>
        q.eq("unit", unit).eq("decided.actor.operatorId", actorId),
      )
      .filter((q) => q.neq(q.field("refundCompletion"), undefined))
      .collect(),
    ctx.db
      .query("orderChanges")
      .withIndex("by_refund_responsible", (q) =>
        q
          .eq("unit", unit)
          .eq("cancellationRouting.responsible.operatorId", actorId),
      )
      .filter((q) => q.neq(q.field("refundCompletion"), undefined))
      .collect(),
  ]);
  return [...new Map(rows.flat().map((row) => [row._id, row])).values()];
}

export async function refundResultUnread(
  ctx: Context,
  unit: string,
  actorId: Id<"operators">,
  eventId: Id<"orderFinancialEvents">,
) {
  const row = await ctx.db
    .query("administrativeReceipts")
    .withIndex("by_unit_key", (q) =>
      q.eq("unit", unit).eq("key", `refund-result:${eventId}`),
    )
    .filter((q) =>
      q.and(
        q.eq(q.field("operatorId"), actorId),
        q.eq(q.field("fingerprint"), `completed:${eventId}`),
      ),
    )
    .first();
  return !row?.acknowledgedAt;
}

export async function pendingRefunds(ctx: Context, unit: string) {
  const records = await ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_unit_state", (q) =>
      q.eq("unit", unit).eq("state", "pending"),
    )
    .filter((q) =>
      q.and(
        q.neq(q.field("adjustmentVersion"), undefined),
        q.neq(q.field("receipt"), undefined),
      ),
    )
    .collect();
  const rows = [] as {
    record: Financial;
    number: string;
    customer: string;
    stage: "refund" | "check";
    amountCents: number;
  }[];
  for (let offset = 0; offset < records.length; offset += 16) {
    const batch = await Promise.all(
      records.slice(offset, offset + 16).map(async (record) => {
        const info = await refundOrderInfo(ctx, record);
        const pending = info && refundStage(record, info.totalCents);
        return info && pending
          ? { record, number: info.number, customer: info.customer, ...pending }
          : null;
      }),
    );
    for (const row of batch) if (row) rows.push(row);
  }
  return rows;
}
