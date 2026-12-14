import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx } from "../_generated/server";
import type { Id, Doc } from "../_generated/dataModel";
import { businessAccess } from "../business/profile";
import { cashPrintScope, printFailure } from "./attendancePrintContracts";
import {
  attendancePrintAccess,
  printingActor,
  validPrintRequest,
} from "./attendancePrintHelpers";
import {
  authorizeStation,
  stationCredential,
  stationForUnit,
} from "./printStations";

export async function printEvent(
  ctx: MutationCtx,
  job: Doc<"cashPrintJobs">,
  action: Doc<"cashPrintEvents">["action"],
  actorName: string,
  requestId?: string,
) {
  await ctx.db.insert("cashPrintEvents", {
    unit: job.unit,
    orderKey: job.orderKey,
    jobId: job._id,
    at: Date.now(),
    action,
    actorName,
    attempt: job.attempt,
    ...(requestId ? { requestId } : {}),
  });
}
export function projectedPrintState(job: Doc<"cashPrintJobs">) {
  return job.state === "processing" && (job.leaseUntil ?? 0) < Date.now()
    ? ("uncertain" as const)
    : job.state;
}
export const claim = mutation({
  args: stationCredential,
  handler: async (ctx, args) => {
    const station = await authorizeStation(ctx, args);
    if (!station.ready || (station.lastSeenAt ?? 0) < Date.now() - 30_000)
      return null;
    const expired = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_lease", (q) =>
        q
          .eq("unit", station.unit)
          .eq("state", "processing")
          .lt("leaseUntil", Date.now()),
      )
      .take(20);
    for (const job of expired) {
      await ctx.db.patch(job._id, {
        state: "uncertain",
        failure: "confirmation_lost",
        updatedAt: Date.now(),
      });
      await printEvent(ctx, job, "uncertain", station.label);
    }
    const active = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_lease", (q) =>
        q
          .eq("unit", station.unit)
          .eq("state", "processing")
          .gte("leaseUntil", Date.now()),
      )
      .first();
    if (active) return null;
    const job = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_unit_state", (q) =>
        q.eq("unit", station.unit).eq("state", "queued"),
      )
      .first();
    if (!job) return null;
    const document = await ctx.db.get(job.documentId);
    if (!document || document.unit !== station.unit)
      throw new ConvexError("print_unavailable");
    const attempt = job.attempt + 1;
    const attemptId = `${job._id}:${attempt}:${Date.now()}`;
    const leaseUntil = Date.now() + 60_000;
    await ctx.db.patch(job._id, {
      state: "processing",
      stationId: station._id,
      attempt,
      attemptId,
      leaseUntil,
      updatedAt: Date.now(),
      failure: undefined,
    });
    await printEvent(ctx, { ...job, attempt }, "claimed", station.label);
    return {
      jobId: job._id,
      attemptId,
      leaseUntil,
      document: document.document,
      copies: job.copies,
      reprint: job.reprint,
      printerName: station.printerName,
    };
  },
});
export const acknowledge = mutation({
  args: {
    ...stationCredential,
    jobId: v.id("cashPrintJobs"),
    attemptId: v.string(),
    state: v.union(
      v.literal("sent"),
      v.literal("failed"),
      v.literal("uncertain"),
    ),
    failure: v.optional(printFailure),
  },
  handler: async (ctx, args) => {
    const station = await authorizeStation(ctx, args),
      job = await ctx.db.get(args.jobId);
    if (!job || job.unit !== station.unit || job.stationId !== station._id)
      throw new ConvexError("print_station_unauthorized");
    if (job.attemptId !== args.attemptId)
      throw new ConvexError("print_conflict");
    if (job.state === args.state) return { state: job.state };
    if (
      !["processing", "uncertain"].includes(job.state) ||
      (job.state === "uncertain" && args.state !== "sent")
    )
      throw new ConvexError("print_conflict");
    await ctx.db.patch(job._id, {
      state: args.state,
      updatedAt: Date.now(),
      leaseUntil: undefined,
      ...(args.state === "sent"
        ? { sentAt: Date.now(), failure: undefined }
        : { failure: args.failure ?? "confirmation_lost" }),
    });
    await printEvent(ctx, job, args.state, station.label);
    return { state: args.state };
  },
});
export const retry = mutation({
  args: {
    ...cashPrintScope,
    jobId: v.id("cashPrintJobs"),
    requestId: v.string(),
    confirmedNotPrinted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.unit !== args.unit)
      throw new ConvexError("print_unavailable");
    const actor = await attendancePrintAccess(ctx, args, job.order);
    if (!validPrintRequest(args.requestId))
      throw new ConvexError("print_invalid");
    const events = await ctx.db
      .query("cashPrintEvents")
      .withIndex("by_job", (q) => q.eq("jobId", job._id))
      .collect();
    if (events.some((event) => event.requestId === args.requestId))
      return { jobId: job._id, state: projectedPrintState(job) };
    const state = projectedPrintState(job);
    if (state !== "failed" && state !== "uncertain")
      throw new ConvexError("print_conflict");
    if (state === "uncertain" && !args.confirmedNotPrinted)
      throw new ConvexError("print_confirmation_required");
    await ctx.db.patch(job._id, {
      state: "queued",
      updatedAt: Date.now(),
      attemptId: undefined,
      leaseUntil: undefined,
      failure: undefined,
    });
    await printEvent(ctx, job, "retry", actor.name, args.requestId);
    return { jobId: job._id, state: "queued" as const };
  },
});
export async function enqueuePrintDocument(
  ctx: MutationCtx,
  args: {
    unit: string;
    order?: Doc<"cashPrintJobs">["order"];
    orderKey: string;
    documentId: Id<"cashPrintDocuments">;
    requestId: string;
    requestFingerprint: string;
    actor: Doc<"operators">;
    reprint: boolean;
  },
) {
  const station = await stationForUnit(ctx, args.unit);
  const jobId = await ctx.db.insert("cashPrintJobs", {
    unit: args.unit,
    ...(args.order ? { order: args.order } : {}),
    orderKey: args.orderKey,
    documentId: args.documentId,
    requestId: args.requestId,
    requestFingerprint: args.requestFingerprint,
    actorId: args.actor._id,
    requestedBy: printingActor(args.actor),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    state: "queued",
    copies: station?.copies ?? 1,
    reprint: args.reprint,
    attempt: 0,
  });
  await printEvent(ctx, (await ctx.db.get(jobId))!, "queued", args.actor.name);
  return jobId;
}
export const reprint = mutation({
  args: {
    ...cashPrintScope,
    jobId: v.id("cashPrintJobs"),
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const original = await ctx.db.get(args.jobId);
    if (!original || original.unit !== args.unit)
      throw new ConvexError("print_unavailable");
    const actor = await attendancePrintAccess(ctx, args, original.order);
    if (!validPrintRequest(args.requestId))
      throw new ConvexError("print_invalid");
    if (projectedPrintState(original) !== "sent")
      throw new ConvexError("print_conflict");
    const fingerprint = JSON.stringify([
      "reprint",
      original._id,
      original.documentId,
    ]);
    const previous = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_request", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("requestId", args.requestId),
      )
      .collect();
    if (previous.length) {
      if (previous.some((job) => job.requestFingerprint !== fingerprint))
        throw new ConvexError("print_conflict");
      return { jobId: previous[0]._id };
    }
    return {
      jobId: await enqueuePrintDocument(ctx, {
        ...args,
        actor,
        order: original.order,
        orderKey: original.orderKey,
        documentId: original.documentId,
        requestFingerprint: fingerprint,
        reprint: true,
      }),
    };
  },
});
export const recent = query({
  args: cashPrintScope,
  handler: async (ctx, args) => {
    await businessAccess(ctx, args);
    const rows = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_unit_created", (q) => q.eq("unit", args.unit))
      .order("desc")
      .take(20);
    return Promise.all(
      rows.map(async (job) => {
        const doc = await ctx.db.get(job.documentId);
        return {
          id: job._id,
          number: doc?.document.orderNumber ?? "Teste",
          kind: doc?.document.kind ?? "test",
          state: projectedPrintState(job),
          createdAt: job.createdAt,
          reprint: job.reprint,
          leaseUntil: job.leaseUntil ?? null,
          attempt: job.attempt,
        };
      }),
    );
  },
});
