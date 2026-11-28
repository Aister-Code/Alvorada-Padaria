import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { authorize } from "../operations/finance";
import {
  attendancePrintSnapshot,
  printHash,
  printingActor,
  validPrintRequest,
} from "../operations/attendancePrintHelpers";
import { enqueuePrintDocument } from "../operations/printQueue";
import { stationForUnit, stationSummary } from "../operations/printStations";
import type { AttendancePrintDocument } from "../operations/attendancePrintContracts";
import { requireCreditClient } from "./credit";
import { formatClientCode } from "./contracts";
import { clientAccounts } from "./receivables";
import { receivableTotals } from "./receivableReportModel";

const selection = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(v.literal("atendimento"), v.literal("caixa")),
  clientId: v.id("clientRegistrations"),
  keys: v.array(v.string()),
  format: v.union(v.literal("summary"), v.literal("detailed")),
};
type Selection = {
  credential: string;
  unit: string;
  mode: "atendimento" | "caixa";
  clientId: Id<"clientRegistrations">;
  keys: string[];
  format: "summary" | "detailed";
};
async function snapshot(ctx: QueryCtx | MutationCtx, args: Selection) {
  const actor = await authorize(ctx, args);
  const client = await requireCreditClient(ctx, args.unit, args.clientId);
  if (
    !args.keys.length ||
    args.keys.length > 100 ||
    new Set(args.keys).size !== args.keys.length
  )
    throw new ConvexError("print_invalid");
  const all = await clientAccounts(ctx, args.unit, args.clientId);
  const accounts = all.filter((a) => args.keys.includes(a.key));
  if (accounts.length !== args.keys.length)
    throw new ConvexError("receivable_conflict");
  const facts = new Map<
    string,
    Awaited<ReturnType<typeof attendancePrintSnapshot>>
  >();
  for (const a of accounts)
    if (!facts.has(a.orderKey))
      facts.set(
        a.orderKey,
        await attendancePrintSnapshot(ctx, { ...args, order: a.order }),
      );
  const now = Date.now();
  const totals = receivableTotals(accounts, now);
  const content: Omit<AttendancePrintDocument, "issuedAt" | "number"> = {
    kind: "conference",
    company: facts.values().next().value!.company,
    orderNumber: "",
    customer: client.name,
    modality: "Contas do cliente",
    attendant: null,
    issuedBy: { name: actor.name, id: actor.operatorId },
    items: [],
    subtotalCents: totals.amountCents,
    discountCents: 0,
    deliveryCents: 0,
    totalCents: totals.amountCents,
    receivedCents: totals.appliedCents,
    refundedCents: 0,
    balanceCents: totals.balanceCents,
    paymentIssue: false,
    payments: [],
    selectedPaymentKeys: [],
    paperWidthMm: 80,
    printableWidthMm: 72,
    receivables: {
      clientCode: formatClientCode(client.code),
      format: args.format,
      overdueCents: totals.overdueCents,
      accounts: accounts.map((a) => {
        const fact = facts.get(a.orderKey)!;
        return {
          key: a.key,
          number: a.number,
          installment: a.installment,
          purchasedAt: a.purchasedAt,
          dueAt: a.dueAt,
          amountCents: a.amountCents,
          appliedCents: a.appliedCents,
          balanceCents: a.balanceCents,
          seller: fact.attendant,
          modality: fact.modality,
          items: args.format === "detailed" ? fact.items : [],
        };
      }),
    },
  };
  const fingerprint = await printHash(
    JSON.stringify([content, [...facts.values()].map((f) => f.fingerprint)]),
  );
  return {
    actor,
    content,
    fingerprint,
    companyReady: [...facts.values()].every((f) => f.companyReady),
    now,
  };
}
export const preview = query({
  args: selection,
  handler: async (ctx, args) => {
    const s = await snapshot(ctx, args);
    return {
      document: { ...s.content, number: "Prévia", issuedAt: s.now },
      fingerprint: s.fingerprint,
      companyReady: s.companyReady,
      station: stationSummary(await stationForUnit(ctx, args.unit)),
    };
  },
});
export const enqueue = mutation({
  args: { ...selection, fingerprint: v.string(), requestId: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (
      !validPrintRequest(args.requestId) ||
      !validPrintRequest(args.fingerprint)
    )
      throw new ConvexError("print_invalid");
    const requestFingerprint = await printHash(
      JSON.stringify([
        args.clientId,
        [...args.keys].sort(),
        args.format,
        args.fingerprint,
      ]),
    );
    const old = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_request", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("requestId", args.requestId),
      )
      .collect();
    if (old.length) {
      if (old.length !== 1 || old[0].requestFingerprint !== requestFingerprint)
        throw new ConvexError("print_conflict");
      return {
        jobId: old[0]._id,
        station: stationSummary(await stationForUnit(ctx, args.unit)),
      };
    }
    const s = await snapshot(ctx, args);
    if (s.fingerprint !== args.fingerprint)
      throw new ConvexError("receivable_conflict");
    if (!s.companyReady) throw new ConvexError("business_profile_missing");
    const orderKey = `client:${args.clientId}:receivables`;
    const documentId = await ctx.db.insert("cashPrintDocuments", {
      unit: args.unit,
      orderKey,
      fingerprint: s.fingerprint,
      document: {
        ...s.content,
        number: `EXT-${s.now}-${args.requestId.slice(0, 6)}`,
        issuedAt: s.now,
      },
      issuedBy: printingActor(actor),
    });
    const jobId = await enqueuePrintDocument(ctx, {
      unit: args.unit,
      orderKey,
      documentId,
      requestId: args.requestId,
      requestFingerprint,
      actor,
      reprint: false,
    });
    return {
      jobId,
      station: stationSummary(await stationForUnit(ctx, args.unit)),
    };
  },
});
