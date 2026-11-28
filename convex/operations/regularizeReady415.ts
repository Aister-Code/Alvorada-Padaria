import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  conferenceForOrder,
  conferenceReadyForCourier,
  conferenceSource,
} from "./fulfillment";
import { confirmedConference } from "./fulfillmentContracts";
import { dispatchForOrder } from "./dispatchContracts";
import { activeCorrections } from "./conferenceCorrectionContracts";
import { readServiceJourney } from "./serviceJourney";

const decisionId = "DEC-CATALOGO-415" as const;
const unit = "matriz";
const protocols = [2, 3, 4, 5, 6] as const;
const ticket = v.object({
  requestId: v.id("catalogOrderRequests"),
  version: v.number(),
  fingerprint: v.string(),
});
async function digest(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** Fixed, explicitly approved batch. No public endpoint or generic stage reset. */
async function reviewedBatch(ctx: QueryCtx | MutationCtx) {
  const rows = [];
  for (const protocolNumber of protocols) {
    const request = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_protocol", (q) =>
        q.eq("unit", unit).eq("protocolNumber", protocolNumber),
      )
      .unique();
    if (!request) throw new ConvexError("regularization_order_missing");
    const order = { kind: "catalog" as const, requestId: request._id };
    const row = await conferenceForOrder(ctx, unit, order);
    if (!row) throw new ConvexError("regularization_conference_missing");
    // A retry after normal operator progress must never reopen the order.
    if (row.readyRegularization?.decisionId === decisionId) {
      rows.push({ request, row, source: null, confirmed: null });
      continue;
    }
    const source = await conferenceSource(ctx, unit, order);
    const confirmed = confirmedConference(row, source.fingerprint);
    const dispatch = await dispatchForOrder(ctx, unit, order);
    const journey = await readServiceJourney(ctx, unit, order);
    const financial = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", row.orderKey),
      )
      .unique();
    if (
      source.cancelled ||
      !source.required ||
      source.destination !== "delivery" ||
      source.number !== `#${String(protocolNumber).padStart(6, "0")}` ||
      request.attendanceState !== "aceito" ||
      source.catalogOrder?.preparationReadyAt === undefined ||
      !source.items.length ||
      !source.items.every((item) => item.prepared) ||
      row.state !== "released" ||
      !row.released ||
      row.service ||
      row.courierReview ||
      row.impediment ||
      row.problemRoutingRequired ||
      activeCorrections(row).length ||
      row.fingerprint !== source.fingerprint ||
      !confirmed ||
      dispatch ||
      journey?.stage !== "delivery" ||
      journey.physicalComplete ||
      financial?.state === "finalized" ||
      financial?.served
    )
      throw new ConvexError("regularization_ineligible");
    rows.push({ request, row, source, confirmed });
  }
  return rows;
}

export const preview = internalQuery({
  args: { decisionId: v.literal(decisionId) },
  handler: async (ctx) => {
    const batch = await reviewedBatch(ctx);
    return Promise.all(
      batch.map(async ({ request, row, source }) => ({
        number: `#${String(request.protocolNumber).padStart(6, "0")}`,
        requestId: request._id,
        version: row.version,
        fingerprint: await digest(source?.fingerprint ?? row.fingerprint),
        alreadyRegularized: !!row.readyRegularization,
        stage: (await readServiceJourney(ctx, unit, row.order))?.stage ?? null,
        readyForCourierChoice: await conferenceReadyForCourier(
          ctx,
          unit,
          row.order,
        ),
      })),
    );
  },
});

export const apply = internalMutation({
  args: {
    decisionId: v.literal(decisionId),
    expected: v.array(ticket),
  },
  handler: async (ctx, args) => {
    const batch = await reviewedBatch(ctx);
    if (
      args.expected.length !== protocols.length ||
      new Set(args.expected.map((t) => t.requestId)).size !==
        protocols.length ||
      args.expected.some(
        (t) => !batch.some((r) => r.request._id === t.requestId),
      )
    )
      throw new ConvexError("regularization_scope_mismatch");
    // Validate the entire preview before the first write; Convex commits atomically.
    for (const { request, row, source } of batch) {
      if (row.readyRegularization) continue;
      const expected = args.expected.find((t) => t.requestId === request._id)!;
      if (
        expected.version !== row.version ||
        expected.fingerprint !== (await digest(source!.fingerprint))
      )
        throw new ConvexError("regularization_conflict");
    }
    const at = Date.now();
    const results = [];
    for (const { request, row, source, confirmed } of batch) {
      const alreadyRegularized = !!row.readyRegularization;
      const version = row.readyRegularization
        ? row.readyRegularization.previousVersion + 1
        : row.version + 1;
      if (!alreadyRegularized)
        await ctx.db.patch(row._id, {
          state: "pending",
          released: undefined,
          version,
          updatedAt: at,
          confirmation: {
            fact: confirmed!,
            fingerprint: source!.fingerprint,
            version,
          },
          readyRegularization: {
            decisionId,
            at,
            previousVersion: row.version,
            previousUpdatedAt: row.updatedAt,
            previousRelease: row.released!,
            ...(row.confirmation
              ? { previousConfirmation: row.confirmation }
              : {}),
          },
        });
      results.push({
        number: `#${String(request.protocolNumber).padStart(6, "0")}`,
        version,
        alreadyRegularized,
      });
    }
    return { decisionId, results };
  },
});
