import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import { isFinancialAccount } from "./accountingContracts";

type Ctx = QueryCtx | MutationCtx;
type Input = {
  method: string;
  accountId?: Id<"financialAccounts">;
  accountVersion?: number;
  terminal?: string | null;
};

export function paymentDestinations(
  record: Doc<"orderFinancialRecords"> | null,
) {
  return [
    ...(record?.receipt
      ? [{ ...record.receipt, sourceKey: "receipt", direction: "in" as const }]
      : []),
    ...(record?.supplements ?? []).map((r, i) => ({
      ...r,
      sourceKey: `supplement:${i}`,
      direction: "in" as const,
    })),
    ...(record?.refunds ?? []).map((r, i) => ({
      ...r,
      sourceKey: `refund:${i}`,
      direction: "out" as const,
    })),
  ].map(({ sourceKey, direction, method, amountCents, account }) => ({
    sourceKey,
    direction,
    method,
    amountCents,
    ...(account ? { account } : {}),
  }));
}
export async function pixAccounts(ctx: Ctx) {
  return (await ctx.db.query("financialAccounts").collect())
    .filter(
      (r) =>
        r.active &&
        isFinancialAccount(r) && !r.financialRole &&
        !["cash", "sipag", "cielo"].includes(r.defaultKey ?? ""),
    )
    .map((r) => ({ id: r._id, code: r.code, name: r.name, version: r.version }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** Destination only: this is never proof of a bank credit or a reconciliation. */
export async function paymentAccount(ctx: Ctx, input: Input) {
  if (input.accountId) {
    const row = await ctx.db.get(input.accountId);
    if (
      input.method !== "pix" ||
      !row?.active ||
      !isFinancialAccount(row) || row.financialRole ||
      ["cash", "sipag", "cielo"].includes(row.defaultKey ?? "") ||
      row.version !== input.accountVersion
    )
      throw new ConvexError("finance_account_unavailable");
    return {
      id: row._id,
      code: row.code,
      name: row.name,
      version: row.version,
    };
  }
  if (input.accountVersion !== undefined)
    throw new ConvexError("finance_account_unavailable");
  const key =
    input.method === "cash"
      ? "cash"
      : ["credit", "debit"].includes(input.method)
        ? input.terminal === "Sipag"
          ? "sipag"
          : input.terminal === "Cielo"
            ? "cielo"
            : null
        : null;
  if (!key) return undefined; // An old/manual Pix without an explicit destination stays pending.
  const row = await ctx.db
    .query("financialAccounts")
    .withIndex("by_default", (q) => q.eq("defaultKey", key))
    .unique();
  return row?.active && row.kind === "movement"
    ? { id: row._id, code: row.code, name: row.name, version: row.version }
    : undefined;
}

export async function refundAccount(
  ctx: Ctx,
  record: Doc<"orderFinancialRecords">,
  input: Input,
) {
  if (!["credit", "debit"].includes(input.method) || input.accountId)
    return paymentAccount(ctx, input);
  const parts = [record.receipt, ...(record.supplements ?? [])].filter(
    (part) => part?.method === input.method,
  );
  const terminals = new Set(parts.map((part) => part?.terminal));
  if (!parts.length || terminals.size !== 1) return undefined;
  return paymentAccount(ctx, { ...input, terminal: parts[0]!.terminal });
}
