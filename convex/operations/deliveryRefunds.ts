import { v } from "convex/values";
import { query } from "../_generated/server";
import { basketOrder } from "./basketContracts";
import { authorize } from "./finance";
import { financialRecord, financialSource } from "./financeHelpers";
import { netReceived } from "./financeContracts";
import { refundCauses } from "./refundModel";
import { originalCardPayments } from "./deliveryRefundContracts";
import { hasOperationalRole } from "../auth/rolePermissions";
import { participantReceived } from "./tableSplitContracts";

export const detail = query({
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
    const actor = await authorize(ctx, args, args.order);
    const record = await financialRecord(ctx, args.unit, args.order);
    if (!record?.receipt || !record.adjustmentVersion) return null;
    const source = await financialSource(ctx, args.unit, args.order);
    const amountCents = netReceived(record) - source.totalCents;
    if (
      amountCents <= 0 &&
      !hasOperationalRole(actor, ["gerente", "caixa"], args.unit)
    )
      return null;
    const causes = await refundCauses(ctx, record);
    // Unknown older causes remain generic. Never label cancelled goods as delivery.
    const deliveryOnly =
      causes.length > 0 &&
      causes.every(
        (change) =>
          change.previousDeliveryCents !== undefined &&
          change.previousDeliveryCents > change.deliveryCents &&
          change.previousTotalCents - change.totalCents ===
            change.previousDeliveryCents - change.deliveryCents,
      );
    const canRefund = hasOperationalRole(
      actor,
      ["gerente", "caixa"],
      args.unit,
    );
    return {
      amountCents: Math.max(0, amountCents),
      recordId: record._id,
      version: record.version,
      deliveryOnly,
      canRefund,
      canUseProducts:
        args.unit === "matriz" && !source.cancelled && args.mode !== "delivery",
      originalMethod: record.receipt.method,
      participants:
        record.tableSplit?.participants.map((part) => ({
          id: part.id,
          name: part.name,
          receivedCents: participantReceived(record, part.id),
        })) ?? [],
      cards: canRefund
        ? originalCardPayments(record).map((part) => ({
            sourceKey: part.sourceKey,
            method: part.method,
            grossCents: part.amountCents,
            reference: part.reference,
            fee:
              record.paymentFees?.find(
                (fee) => fee.sourceKey === part.sourceKey,
              ) ?? null,
          }))
        : [],
    };
  },
});
