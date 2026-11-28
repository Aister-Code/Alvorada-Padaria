import { formatSaleQuantity } from "../catalog/saleQuantity";
import type { MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { ChangedItem } from "./changesContracts";
import { recipe } from "../catalog/preparationRecipe";
import { dispatchForOrder } from "./dispatchContracts";

function specifications(item: ChangedItem) {
  if (!item.configuration) return item.note || "Sem observação";
  const r = recipe(item.configuration);
  return (
    [
      r.sizeLabel,
      r.border,
      ...r.compositions.map((c) =>
        [c.label, c.description].filter(Boolean).join(": "),
      ),
      ...r.sections.flatMap((s) => [
        s.label,
        s.description,
        ...s.additions,
        ...s.removals,
      ]),
      item.note || r.note,
    ]
      .filter(Boolean)
      .join(" · ") || "Sem observação"
  );
}
export function conferenceDifference(
  before: ChangedItem[],
  after: ChangedItem[],
) {
  const current = after.filter((item) => item.quantity > 0);
  const lines: string[] = [];
  for (const old of before) {
    const next = current.find((i) => i.key === old.key);
    if (!next) {
      lines.push(
        `${formatSaleQuantity(old.quantity, old.saleUnit ?? old.configuration?.saleUnit)} ${old.name}: removido`,
      );
      continue;
    }
    if (old.quantity !== next.quantity)
      lines.push(
        `${old.name} · quantidade: ${formatSaleQuantity(old.quantity, old.saleUnit ?? old.configuration?.saleUnit)} → ${formatSaleQuantity(next.quantity, next.saleUnit ?? next.configuration?.saleUnit)}`,
      );
    if (old.name !== next.name) lines.push(`${old.name} → ${next.name}`);
    const a = specifications(old),
      b = specifications(next);
    if (a !== b) lines.push(`${next.name} · ${a} → ${b}`);
  }
  for (const item of current.filter(
    (i) => !before.some((old) => old.key === i.key),
  ))
    lines.push(
      `Incluído: ${formatSaleQuantity(item.quantity, item.saleUnit ?? item.configuration?.saleUnit)} ${item.name} · ${specifications(item)}`,
    );
  return lines.join("\n");
}
export async function recordCourierCorrection(
  ctx: MutationCtx,
  args: {
    conference: Doc<"orderConferences"> | null;
    change: Doc<"orderChanges">;
    before: ChangedItem[];
    after: ChangedItem[];
    fingerprint: string;
    fact: NonNullable<Doc<"orderChanges">["decided"]>;
    number: string;
  },
) {
  const { conference, change, fact } = args;
  if (
    !conference?.released ||
    conference.state !== "released" ||
    change.cancelAll
  )
    return;
  const dispatch = await dispatchForOrder(ctx, change.unit, change.order);
  // The requester must actually be the assigned courier, including delegated delivery functions.
  if (
    !dispatch ||
    dispatch.assignedTo !== change.requested.actor.operatorId ||
    dispatch.state !== "assigned" ||
    dispatch.departed
  )
    return;
  const difference = conferenceDifference(args.before, args.after);
  if (!difference) return;
  const operationId = `conference-difference:${change._id}`;
  if (
    await ctx.db
      .query("administrativeMessages")
      .withIndex("by_sender_operation", (q) =>
        q
          .eq("senderId", change.requested.actor.operatorId)
          .eq("operationId", operationId),
      )
      .unique()
  )
    return;
  const version = conference.version + 1;
  await ctx.db.patch(conference._id, {
    courierReview: {
      fingerprint: args.fingerprint,
      courierId: dispatch.assignedTo,
      changeId: change._id,
      fact,
    },
    version,
    updatedAt: fact.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    unit: change.unit,
    orderKey: conference.orderKey,
    conferenceId: conference._id,
    version,
    action: "courier_correction",
    fact,
    note: `Ajuste do entregador ${change.requested.actor.name}\n${difference}`,
    fingerprint: args.fingerprint,
  });
  const note = `${change.requested.actor.name} ajustou o pedido após a conferência.\n${difference}\nAplicado por ${fact.actor.name}.`;
  const messageId = await ctx.db.insert("administrativeMessages", {
    unit: change.unit,
    senderId: change.requested.actor.operatorId,
    senderName: change.requested.actor.name,
    recipientIds: [conference.released.actor.operatorId],
    recipientNames: [conference.released.actor.name],
    kind: "notice",
    area: "pedidos",
    title: `Pedido ${args.number} ajustado`,
    note,
    status: "pending",
    reason: "",
    version: 1,
    createdAt: new Date(fact.at).toISOString(),
    updatedAt: new Date(fact.at).toISOString(),
    operationId,
    operationFingerprint: args.fingerprint,
    conferenceDifference: { order: change.order, changeId: change._id },
  });
  await ctx.db.insert("administrativeEvents", {
    unit: change.unit,
    key: `message:${messageId}`,
    actorId: fact.actor.operatorId,
    actorName: fact.actor.name,
    action: "Ajuste aplicado",
    reason: "",
    date: new Date(fact.at).toISOString(),
    snapshot: note,
  });
}
