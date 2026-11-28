import { ConvexError, v } from "convex/values";
import { query, mutation } from "../_generated/server";
import {
  cashPrintOrderScope,
  cashPrintScope,
  type AttendancePrintDocument,
} from "./attendancePrintContracts";
import {
  attendancePrintAccess,
  attendancePrintSnapshot,
  paymentKeysForVersions,
  printHash,
  printingActor,
  validPrintRequest,
} from "./attendancePrintHelpers";
import { dispatchKey } from "./dispatchContracts";
import { stationForUnit, stationSummary } from "./printStations";
import { enqueuePrintDocument, projectedPrintState } from "./printQueue";
import { businessAccess } from "../business/profile";
import {
  enqueueProductionPrint,
  productionPrintSnapshot,
} from "./productionPrints";

export const context = query({
  args: cashPrintOrderScope,
  handler: async (ctx, args) => {
    const snapshot = await attendancePrintSnapshot(ctx, args);
    const production = await productionPrintSnapshot(
      ctx,
      args.unit,
      args.order,
    ).catch((error) => {
      if (
        error instanceof ConvexError &&
        error.data === "print_production_route"
      )
        return null;
      throw error;
    });
    return {
      productionAvailable: Boolean(production?.items.length),
      productionIssue: production ? null : "Posto de preparo não configurado",
      productionFingerprint: production?.fingerprint ?? null,
      fingerprint: snapshot.fingerprint,
      number: snapshot.source.number,
      companyReady: snapshot.companyReady,
      totalCents: snapshot.source.totalCents,
      receivedCents: snapshot.receivedCents,
      balanceCents: snapshot.balanceCents,
      paymentIssue: snapshot.paymentIssue,
      payments: snapshot.payments.map((payment) => ({
        key: payment.key,
        method: payment.method,
        amountCents: payment.amountCents,
        at: payment.at,
        actor: payment.actor.name,
      })),
      station: stationSummary(await stationForUnit(ctx, args.unit)),
    };
  },
});
export const enqueue = mutation({
  args: {
    ...cashPrintOrderScope,
    requestId: v.string(),
    expectedFingerprint: v.string(),
    kind: v.union(
      v.literal("conference"),
      v.literal("payment"),
      v.literal("both"),
      v.literal("production"),
    ),
    paymentKeys: v.optional(v.array(v.string())),
    paymentFromVersion: v.optional(v.number()),
    paymentThroughVersion: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await attendancePrintAccess(ctx, args, args.order);
    if (
      !validPrintRequest(args.requestId) ||
      !/^[a-f0-9]{64}$/.test(args.expectedFingerprint)
    )
      throw new ConvexError("print_invalid");
    if (args.kind === "production") {
      const jobs = await enqueueProductionPrint(ctx, { ...args, actor });
      if (!jobs.length) throw new ConvexError("print_unavailable");
      return {
        jobs,
        station: stationSummary(await stationForUnit(ctx, args.unit)),
      };
    }
    const requestFingerprint = JSON.stringify([
      dispatchKey(args.order),
      args.expectedFingerprint,
      args.kind,
      args.paymentKeys ?? null,
      args.paymentFromVersion ?? null,
      args.paymentThroughVersion ?? null,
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
      if (previous.some((job) => job.requestFingerprint !== requestFingerprint))
        throw new ConvexError("print_conflict");
      return {
        jobs: previous.map((job) => job._id),
        station: stationSummary(await stationForUnit(ctx, args.unit)),
      };
    }
    const current = await attendancePrintSnapshot(ctx, args);
    if (current.fingerprint !== args.expectedFingerprint)
      throw new ConvexError("print_conflict");
    if (!current.companyReady)
      throw new ConvexError("business_profile_missing");
    let keys =
      args.paymentKeys ??
      (current.payments.length
        ? [current.payments[current.payments.length - 1].key]
        : []);
    if (
      args.paymentFromVersion !== undefined ||
      args.paymentThroughVersion !== undefined
    ) {
      if (
        args.paymentKeys ||
        args.paymentFromVersion === undefined ||
        args.paymentThroughVersion === undefined
      )
        throw new ConvexError("print_invalid");
      keys = await paymentKeysForVersions(
        ctx,
        args.unit,
        args.order,
        args.paymentFromVersion,
        args.paymentThroughVersion,
        current.payments,
      );
    }
    if (
      args.kind !== "conference" &&
      (!keys.length ||
        current.paymentIssue ||
        keys.length > current.payments.length ||
        new Set(keys).size !== keys.length ||
        keys.some(
          (key) => !current.payments.some((payment) => payment.key === key),
        ))
    )
      throw new ConvexError("print_payment_unavailable");
    const types =
      args.kind === "both" ? (["conference", "payment"] as const) : [args.kind];
    const jobs = [];
    for (const kind of types) {
      const selected = kind === "payment" ? keys : [];
      const fingerprint = await printHash(
        JSON.stringify([current.fingerprint, kind, selected]),
      );
      let document = await ctx.db
        .query("cashPrintDocuments")
        .withIndex("by_fingerprint", (q) =>
          q
            .eq("unit", args.unit)
            .eq("orderKey", dispatchKey(args.order))
            .eq("fingerprint", fingerprint),
        )
        .unique();
      const reprint = Boolean(document);
      if (!document) {
        const settlements =
          kind === "payment"
            ? await ctx.db
                .query("orderItemSettlements")
                .withIndex("by_order", (q) =>
                  q
                    .eq("unit", args.unit)
                    .eq("orderKey", dispatchKey(args.order)),
                )
                .collect()
            : [];
        const paidItems = [];
        let appliedCreditCents = 0,
          allocatedReceiptCents = 0;
        for (const settlement of settlements) {
          if (settlement.throughVersion <= settlement.fromVersion) continue;
          const settlementKeys = await paymentKeysForVersions(
            ctx,
            args.unit,
            args.order,
            settlement.fromVersion,
            settlement.throughVersion,
            current.payments,
          );
          if (
            settlementKeys.length &&
            settlementKeys.every((key) => selected.includes(key))
          ) {
            appliedCreditCents += settlement.creditCents;
            allocatedReceiptCents += settlement.receivedCents;
            paidItems.push(
              ...settlement.items.map((item) => ({
                name: item.name,
                quantity: item.quantity,
                amountCents: item.amountCents,
                ...(item.valueOnly ? { valueOnly: true } : {}),
              })),
            );
          }
        }
        const content: AttendancePrintDocument = {
          kind,
          number: `${kind === "payment" ? "RCP" : "CONF"}-${args.requestId.slice(0, 12).toUpperCase()}`,
          issuedAt: Date.now(),
          company: current.company,
          orderNumber: current.source.number,
          customer: current.source.customer,
          modality: current.modality,
          attendant: current.attendant,
          ...(kind === "conference"
            ? {
                conferenceReviewer: current.conferenceReviewer,
                ...(current.deliveryPayment
                  ? { deliveryPayment: current.deliveryPayment }
                  : {}),
              }
            : {}),
          issuedBy: {
            name: actor.name,
            ...(actor.operatorId ? { id: actor.operatorId } : {}),
          },
          items: current.items,
          subtotalCents: current.subtotalCents,
          ...(current.interestCents
            ? { interestCents: current.interestCents }
            : {}),
          discountCents: current.source.discountCents,
          deliveryCents: current.source.deliveryCents,
          totalCents: current.source.totalCents,
          receivedCents: current.receivedCents,
          refundedCents: current.refundedCents,
          balanceCents: current.balanceCents,
          paymentIssue: current.paymentIssue,
          payments: current.payments,
          selectedPaymentKeys: selected,
          ...(paidItems.length ? { paidItems } : {}),
          ...(appliedCreditCents ? { appliedCreditCents } : {}),
          ...(paidItems.length
            ? {
                balanceCreditCents: Math.max(
                  0,
                  current.payments
                    .filter((p) => selected.includes(p.key))
                    .reduce((s, p) => s + p.amountCents, 0) -
                    allocatedReceiptCents,
                ),
              }
            : {}),
          paperWidthMm: 80,
          printableWidthMm: 72,
        };
        const id = await ctx.db.insert("cashPrintDocuments", {
          unit: args.unit,
          order: args.order,
          orderKey: dispatchKey(args.order),
          fingerprint,
          document: content,
          issuedBy: printingActor(actor),
        });
        document = (await ctx.db.get(id))!;
      }
      jobs.push(
        await enqueuePrintDocument(ctx, {
          unit: args.unit,
          order: args.order,
          orderKey: dispatchKey(args.order),
          documentId: document._id,
          requestId: args.requestId,
          requestFingerprint,
          actor,
          reprint,
        }),
      );
    }
    return {
      jobs,
      station: stationSummary(await stationForUnit(ctx, args.unit)),
    };
  },
});

export const history = query({
  args: cashPrintOrderScope,
  handler: async (ctx, args) => {
    await attendancePrintAccess(ctx, args, args.order);
    const events = await ctx.db
      .query("cashPrintEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)),
      )
      .order("desc")
      .take(100);
    return Promise.all(
      events.map(async (event) => {
        const job = await ctx.db.get(event.jobId);
        const document = job ? await ctx.db.get(job.documentId) : null;
        if (
          !job ||
          !document ||
          job.unit !== args.unit ||
          document.unit !== args.unit
        )
          throw new ConvexError("print_unavailable");
        return {
          id: event._id,
          jobId: job._id,
          action: event.action,
          at: event.at,
          actor: event.actorName,
          kind: document.document.kind,
          number: document.document.number,
          reprint: job.reprint,
          state: projectedPrintState(job),
          attempt: event.attempt,
          leaseUntil: job.leaseUntil ?? null,
        };
      }),
    );
  },
});
export const document = query({
  args: { ...cashPrintScope, jobId: v.id("cashPrintJobs") },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.unit !== args.unit)
      throw new ConvexError("print_unavailable");
    await attendancePrintAccess(ctx, args, job.order);
    const row = await ctx.db.get(job.documentId);
    if (!row || row.unit !== args.unit)
      throw new ConvexError("print_unavailable");
    return {
      document: row.document,
      reprint: job.reprint,
      state: projectedPrintState(job),
    };
  },
});
export const test = mutation({
  args: { ...cashPrintScope, requestId: v.string() },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    if (!validPrintRequest(args.requestId))
      throw new ConvexError("print_invalid");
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
      if (previous.some((job) => job.requestFingerprint !== "station-test"))
        throw new ConvexError("print_conflict");
      return { jobId: previous[0]._id };
    }
    const content: AttendancePrintDocument = {
      kind: "test",
      number: `TESTE-${args.requestId.slice(0, 12).toUpperCase()}`,
      issuedAt: Date.now(),
      company: null,
      orderNumber: "TESTE",
      customer: "Dados fictícios",
      modality: "Teste de impressão",
      attendant: null,
      issuedBy: { name: actor.name },
      items: [
        {
          key: "test",
          name: "Pão, queijo, café · 1ª e 2ª metade",
          quantity: 2,
          saleUnit: "unidade",
          subtotalCents: 12000,
          details: [
            { label: "Retiradas", text: "Sem cebola, sem orégano" },
            { label: "Adicionais", text: "Acentos: ç ã é ô" },
          ],
        },
      ],
      subtotalCents: 12000,
      discountCents: 0,
      deliveryCents: 0,
      totalCents: 12000,
      receivedCents: 5000,
      refundedCents: 0,
      balanceCents: 7000,
      paymentIssue: false,
      payments: [],
      selectedPaymentKeys: [],
      paperWidthMm: 80,
      printableWidthMm: 72,
    };
    const documentId = await ctx.db.insert("cashPrintDocuments", {
      unit: args.unit,
      orderKey: "test",
      fingerprint: args.requestId,
      document: content,
      issuedBy: printingActor(actor),
    });
    return {
      jobId: await enqueuePrintDocument(ctx, {
        unit: args.unit,
        orderKey: "test",
        documentId,
        requestId: args.requestId,
        requestFingerprint: "station-test",
        actor,
        reprint: false,
      }),
    };
  },
});
