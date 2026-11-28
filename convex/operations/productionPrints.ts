import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import type { AttendancePrintDocument } from "./attendancePrintContracts";
import { changeSource, effectiveReceipt } from "./changesHelpers";
import { recipe } from "../catalog/preparationRecipe";
import { stationForItem } from "../production/stations";
import {
  productionPrintParts,
  productionItemSignature,
  type ProductionPaperItem,
} from "./productionPrintModel";
import { printHash, printingActor } from "./attendancePrintHelpers";
import { dispatchKey } from "./dispatchContracts";
import { paperRecord, plannedPaperProducers } from "./paperPreparationModel";
import { enqueuePrintDocument } from "./printQueue";
import { stationForUnit } from "./printStations";

type Ctx = QueryCtx | MutationCtx;
export async function productionPrintSnapshot(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const source = await changeSource(ctx, unit, order);
  const catalog =
    order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
  const native =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const accepted = catalog?.acceptedOrderId
    ? await ctx.db.get(catalog.acceptedOrderId)
    : null;
  const stored = native
    ? await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", native._id))
        .collect()
    : [];
  const sent = source.items.filter((item) =>
    catalog
      ? Boolean(accepted)
      : stored.some(
          (row) => row._id === item.key && row.presencialSentAt !== undefined,
        ),
  );
  const items: ProductionPaperItem[] = [];
  const paper = await paperRecord(ctx, unit, order);
  const defaults = await plannedPaperProducers(ctx, unit, order);
  for (const item of sent) {
    const route = accepted?.routes.find((row) => row.itemKey === item.key);
    const nativeItem = stored.find((row) => row._id === item.key);
    const station = await stationForItem(
      ctx,
      item.productId,
      route?.station ?? nativeItem?.presencialWorkStation,
    );
    if (!station) throw new ConvexError("print_production_route");
    const details: ProductionPaperItem["details"] = [];
    if (item.configuration) {
      const prepared = recipe(item.configuration);
      if (prepared.size)
        details.push({ label: prepared.sizeLabel, text: prepared.size });
      if (prepared.border)
        details.push({ label: "Borda", text: prepared.border });
      for (const section of prepared.sections) {
        if (
          section.label &&
          !["Retiradas", "Adicionais"].includes(section.label)
        )
          details.push({ label: section.label, text: "" });
        if (section.removals.length)
          details.push({
            label: "Retiradas",
            text: section.removals.join(", "),
          });
        if (section.additions.length)
          details.push({
            label: "Adicionais",
            text: section.additions.join(", "),
          });
      }
      if (item.note) details.push({ label: "Observação", text: item.note });
    } else if (item.note)
      details.push({ label: "Observação", text: item.note });
    const producer =
      paper?.producers.find((p) => p.key === item.key) ??
      defaults.find((p) => p.key === item.key);
    if (producer)
      details.push({
        label: "Preparador",
        text: `${producer.code} | ${producer.name}`,
      });
    items.push({
      key: item.key,
      name: item.name,
      quantity: item.quantity,
      saleUnit: item.configuration?.saleUnit ?? "unidade",
      station,
      ...(producer
        ? { responsible: { name: producer.name, id: producer.code } }
        : {}),
      details,
    });
  }
  // A cancelled order can still produce a stop instruction for an earlier paper.
  const activeItems = source.cancelled ? [] : items;
  const modality = catalog
    ? effectiveReceipt(catalog).delivery.fulfillment === "delivery"
      ? "Delivery"
      : "Retirada"
    : native?.modalidadeAtendimento === "delivery"
      ? "Delivery"
      : native?.modalidadeAtendimento === "mesa"
        ? "Mesa"
        : "Balcão";
  const currentItems = activeItems.map(productionItemSignature);
  const fingerprint = await printHash(
    JSON.stringify([source.number, source.customer, modality, currentItems]),
  );
  const documents = await ctx.db
    .query("cashPrintDocuments")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .collect();
  const previous =
    documents
      .filter(
        (row) => row.document.kind === "production" && row.document.production,
      )
      .sort(
        (a, b) =>
          b.document.production!.revision - a.document.production!.revision,
      )[0] ?? null;
  return {
    source,
    modality,
    items: activeItems,
    currentItems,
    fingerprint,
    previous,
  };
}
export async function enqueueProductionPrint(
  ctx: MutationCtx,
  args: {
    unit: string;
    order: BasketOrder;
    actor: Doc<"operators">;
    requestId: string;
    expectedFingerprint?: string;
    automatic?: boolean;
    onlyKeys?: string[];
  },
) {
  if (args.expectedFingerprint) {
    const previous = await ctx.db
      .query("cashPrintJobs")
      .withIndex("by_request", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", args.actor._id)
          .eq("requestId", args.requestId),
      )
      .collect();
    if (previous.length) {
      const fingerprint = JSON.stringify([
        "production",
        dispatchKey(args.order),
        args.expectedFingerprint,
      ]);
      if (previous.some((row) => row.requestFingerprint !== fingerprint))
        throw new ConvexError("print_conflict");
      return previous.map((row) => row._id);
    }
  }
  const snapshot = await productionPrintSnapshot(ctx, args.unit, args.order);
  const printFingerprint = args.onlyKeys
    ? await printHash(
        JSON.stringify([
          snapshot.fingerprint,
          [...new Set(args.onlyKeys)].sort(),
        ]),
      )
    : snapshot.fingerprint;
  if (
    args.expectedFingerprint &&
    snapshot.fingerprint !== args.expectedFingerprint
  )
    throw new ConvexError("print_conflict");
  const orderKey = dispatchKey(args.order);
  const requestFingerprint = JSON.stringify([
    "production",
    orderKey,
    printFingerprint,
  ]);
  const retried = await ctx.db
    .query("cashPrintJobs")
    .withIndex("by_request", (q) =>
      q
        .eq("unit", args.unit)
        .eq("actorId", args.actor._id)
        .eq("requestId", args.requestId),
    )
    .collect();
  if (retried.length) {
    if (retried.some((row) => row.requestFingerprint !== requestFingerprint))
      throw new ConvexError("print_conflict");
    return retried.map((row) => row._id);
  }
  const existing = await ctx.db
    .query("cashPrintDocuments")
    .withIndex("by_fingerprint", (q) =>
      q
        .eq("unit", args.unit)
        .eq("orderKey", orderKey)
        .eq("fingerprint", printFingerprint),
    )
    .unique();
  if (args.automatic && existing) return [];
  const previousItems: ProductionPaperItem[] =
    snapshot.previous?.document.production?.currentItems.map(
      (text) => JSON.parse(text) as ProductionPaperItem,
    ) ?? [];
  const selectedKeys = args.onlyKeys ? new Set(args.onlyKeys) : null;
  const printedItems = selectedKeys
    ? [
        ...previousItems.filter((i) => !selectedKeys.has(i.key)),
        ...snapshot.items.filter((i) => selectedKeys.has(i.key)),
      ]
    : snapshot.items;
  const changedParts = productionPrintParts(printedItems, previousItems);
  const metadataReprint = Boolean(
    snapshot.previous && !changedParts.length && snapshot.items.length,
  );
  const parts = metadataReprint
    ? productionPrintParts(
        selectedKeys
          ? snapshot.items.filter((i) => selectedKeys.has(i.key))
          : snapshot.items,
      )
    : changedParts;
  if (!existing && !parts.length) return [];
  let documentId = existing?._id;
  if (!documentId) {
    const revision =
      (snapshot.previous?.document.production?.revision ?? 0) + 1;
    const document: AttendancePrintDocument = {
      kind: "production",
      number: `PROD-${args.requestId.slice(0, 12).toUpperCase()}`,
      issuedAt: Date.now(),
      company: null,
      orderNumber: snapshot.source.number,
      customer: snapshot.source.customer,
      modality: snapshot.modality,
      attendant: null,
      issuedBy: {
        name: args.actor.name,
        ...(args.actor.operatorId ? { id: args.actor.operatorId } : {}),
      },
      items: [],
      subtotalCents: 0,
      discountCents: 0,
      deliveryCents: 0,
      totalCents: 0,
      receivedCents: 0,
      refundedCents: 0,
      balanceCents: 0,
      paymentIssue: false,
      payments: [],
      selectedPaymentKeys: [],
      paperWidthMm: 80,
      printableWidthMm: 72,
      production: {
        revision,
        complement: Boolean(snapshot.previous),
        currentItems: selectedKeys
          ? printedItems.map((i) => JSON.stringify(i))
          : snapshot.currentItems,
        parts,
      },
    };
    documentId = await ctx.db.insert("cashPrintDocuments", {
      unit: args.unit,
      order: args.order,
      orderKey,
      fingerprint: printFingerprint,
      document,
      issuedBy: printingActor(args.actor),
    });
  }
  const job = await enqueuePrintDocument(ctx, {
    ...args,
    orderKey,
    documentId,
    requestFingerprint,
    reprint: Boolean(existing) || metadataReprint,
  });
  return [job];
}
/** Disabled by default; the existing authorized send/change is the only trigger. */
export async function printProductionOnSend(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) {
  const station = await stationForUnit(ctx, unit);
  if (!station?.enabled || !station.productionOnSend) return;
  const snapshot = await productionPrintSnapshot(ctx, unit, order);
  // A legacy recipe never receives a fabricated station.
  if (!snapshot.items.length && !snapshot.previous) return;
  const requestId = await printHash(
    JSON.stringify([
      "automatic-production",
      dispatchKey(order),
      snapshot.fingerprint,
    ]),
  );
  await enqueueProductionPrint(ctx, {
    unit,
    order,
    actor,
    requestId,
    automatic: true,
  });
}
