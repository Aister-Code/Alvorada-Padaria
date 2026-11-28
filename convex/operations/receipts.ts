import { ConvexError, v } from "convex/values";
import { mutation } from "../_generated/server";
import { businessAccess } from "../business/profile";
import { businessErrors } from "../business/contracts";
import { basketOrder } from "./basketContracts";
import { financialRecord, financialSource } from "./financeHelpers";
import { changeSource } from "./changesHelpers";
import { netReceived } from "./financeContracts";
import { dispatchKey } from "./dispatchContracts";
import { recipe } from "../catalog/preparationRecipe";
import {
  purchaseReceiptDocument,
  type PurchaseReceiptDocument,
} from "./receiptContracts";
import type { BagResolvedItem } from "../catalog/bagContracts";

function choices(item: BagResolvedItem) {
  const r = recipe(item);
  return [
    r.sizeLabel,
    r.border ?? "",
    ...r.sections.flatMap((s) => [
      s.label ?? "",
      ...s.additions,
      ...s.removals,
    ]),
    r.note,
  ].filter(Boolean);
}
/** DEC-322: issuing a document never collects money or closes an order. */
export const issue = mutation({
  args: { credential: v.string(), unit: v.string(), order: basketOrder },
  returns: purchaseReceiptDocument,
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args);
    const financial = await financialSource(ctx, args.unit, args.order),
      record = await financialRecord(ctx, args.unit, args.order);
    if (
      financial.cancelled ||
      !record?.receipt ||
      netReceived(record) !== financial.totalCents
    )
      throw new ConvexError("receipt_payment_pending");
    const source = await changeSource(ctx, args.unit, args.order);
    if (source.cancelled) throw new ConvexError("receipt_payment_pending");
    const presencialId =
      args.order.kind === "presencial" ? args.order.pedidoId : null;
    const presencial =
      presencialId !== null && args.order.kind === "presencial"
        ? await ctx.db
            .query("itensPedido")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", presencialId))
            .collect()
        : [];
    const items = source.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      saleUnit: item.configuration?.saleUnit ?? "unidade",
      unitCents: item.unitCents,
      subtotalCents:
        item.configuration?.totalCents ??
        Math.round(
          (presencial.find((p) => p._id === item.key)?.subtotal ??
            (item.unitCents * item.quantity) / 100) * 100,
        ),
      details: item.configuration
        ? choices(item.configuration)
        : [item.note].filter(Boolean),
    }));
    const subtotalCents = items.reduce(
      (sum, item) => sum + item.subtotalCents,
      0,
    );
    if (
      !items.length ||
      subtotalCents - source.discountCents + source.deliveryCents !==
        financial.totalCents ||
      items.some(
        (i) =>
          !Number.isFinite(i.quantity) ||
          i.quantity <= 0 ||
          !Number.isSafeInteger(i.subtotalCents) ||
          i.subtotalCents < 0,
      )
    )
      throw new ConvexError("receipt_total_conflict");
    const payments: PurchaseReceiptDocument["payments"] = [
      record.receipt,
      ...(record.supplements ?? []),
    ].map((r) => ({
      kind: "received",
      method: r.method,
      amountCents: r.amountCents,
      at: r.fact.at,
      tenderCents: r.tenderCents,
      changeCents: r.changeCents,
    }));
    payments.push(
      ...(record.refunds ?? []).map((r) => ({
        kind: "refund" as const,
        method: r.method,
        amountCents: -r.amountCents,
        at: r.fact.at,
        tenderCents: null,
        changeCents: null,
      })),
    );
    const content = {
      orderNumber: source.number,
      items,
      subtotalCents,
      discountCents: source.discountCents,
      deliveryCents: source.deliveryCents,
      totalCents: financial.totalCents,
      payments,
    };
    const bytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(content)),
      ),
      fingerprint = Array.from(new Uint8Array(bytes), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    const orderKey = dispatchKey(args.order);
    const previous = await ctx.db
      .query("purchaseReceipts")
      .withIndex("by_fingerprint", (q) =>
        q
          .eq("unit", args.unit)
          .eq("orderKey", orderKey)
          .eq("fingerprint", fingerprint),
      )
      .unique();
    if (previous) return previous.document;
    const company = await ctx.db
      .query("businessProfiles")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if (!company || Object.keys(businessErrors(company.identity)).length)
      throw new ConvexError("business_profile_missing");
    const versions = await ctx.db
      .query("purchaseReceipts")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", orderKey),
      )
      .collect();
    const document: PurchaseReceiptDocument = {
      ...content,
      number:
        source.number.replace(/^#/, "") +
        "-" +
        String(versions.length + 1).padStart(2, "0"),
      issuedAt: Date.now(),
      company: company.identity,
      paperWidthMm: 80,
    };
    await ctx.db.insert("purchaseReceipts", {
      unit: args.unit,
      order: args.order,
      orderKey,
      fingerprint,
      document,
      issuedBy: { operatorId: actor._id, name: actor.name, role: actor.role },
    });
    return document;
  },
});
