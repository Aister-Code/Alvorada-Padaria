import { makeFunctionReference } from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { eligibleCourier } from "../operations/courierPeriods";
import { dispatchForOrder } from "../operations/dispatchContracts";
import { handoff, source } from "../operations/dispatch";
import type { BasketOrder } from "../operations/basketContracts";

type Ctx = QueryCtx | MutationCtx;
export const receiptDelayMs = 5 * 60 * 1000;
export const expirePushMs = 15 * 60 * 1000;
export const pushSendRef = makeFunctionReference<
  "action",
  { deliveryId: Id<"deliveryPushDeliveries"> }
>("notifications/deliveryPushSender:send");
export const escalateRef = makeFunctionReference<
  "mutation",
  { alertId: Id<"deliveryPushAlerts"> }
>("notifications/deliveryPush:escalate");
export function pushConfiguration() {
  const origin = process.env.DELIVERY_PUSH_ORIGIN ?? "";
  let secure = false;
  try {
    const url = new URL(origin);
    secure =
      url.protocol === "https:" &&
      url.origin === origin &&
      !url.username &&
      !url.password;
  } catch {
    /* not configured */
  }
  const publicKey = process.env.DELIVERY_PUSH_VAPID_PUBLIC_KEY ?? "";
  const configured =
    secure &&
    /^[A-Za-z0-9_-]{87}$/.test(publicKey) &&
    Boolean(process.env.DELIVERY_PUSH_VAPID_PRIVATE_KEY) &&
    Boolean(process.env.DELIVERY_PUSH_VAPID_SUBJECT);
  return {
    enabled: process.env.DELIVERY_PUSH_ENABLED === "true" && configured,
    configured,
    origin,
    publicKey,
  };
}
export function validPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return (
      value.length <= 2048 &&
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      (url.hostname === "fcm.googleapis.com" ||
        url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname === "web.push.apple.com" ||
        url.hostname.endsWith(".push.apple.com") ||
        url.hostname === "wns2-par02p.notify.windows.com" ||
        url.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}
export async function digestPushEndpoint(endpoint: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(endpoint),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function pushSession(
  ctx: Ctx,
  sub: Doc<"operatorPushSubscriptions">,
) {
  if (sub.disabledAt !== undefined) return null;
  const session = await ctx.db.get(sub.sessionId);
  if (
    !session ||
    session.operatorRef !== sub.operatorRef ||
    session.revokedAt !== undefined ||
    session.expiresAt <= Date.now()
  )
    return null;
  const actor = await ctx.db.get(sub.operatorRef);
  if (
    !actor?.active ||
    actor.role !== session.baseRole ||
    (actor.authVersion ?? 0) !== session.authVersion
  )
    return null;
  const units = session.units.filter((unit) => actor.units.includes(unit));
  if (!(units.includes(sub.unit) || units.includes("*"))) return null;
  return isManagerRole(actor.role) ||
    (await eligibleCourier(ctx, sub.unit, actor._id))
    ? actor
    : null;
}
export async function deliveryContext(
  ctx: Ctx,
  dispatchId: Id<"orderDispatches">,
) {
  const dispatch = await ctx.db.get(dispatchId);
  if (
    !dispatch ||
    dispatch.state !== "assigned" ||
    dispatch.issue ||
    !(await eligibleCourier(ctx, dispatch.unit, dispatch.assignedTo))
  )
    return null;
  try {
    const original = await source(ctx, dispatch.unit, dispatch.order, true);
    if (!original.ready || original.cancelled || !original.currentDelivery)
      return null;
    const proof = await handoff(ctx, dispatch.unit, dispatch.order, dispatch);
    return { dispatch, proof, number: original.number };
  } catch {
    return null;
  }
}
export async function currentAlert(ctx: Ctx, alert: Doc<"deliveryPushAlerts">) {
  if (!alert.active) return null;
  const current = await deliveryContext(ctx, alert.dispatchId);
  return current &&
    current.proof.fingerprint === alert.fingerprint &&
    current.dispatch.assignedTo === alert.courierId &&
    !current.proof.confirmed
    ? current
    : null;
}
export async function queuePush(
  ctx: MutationCtx,
  alert: Doc<"deliveryPushAlerts">,
  kind: "courier" | "manager",
) {
  const subscriptions =
    kind === "courier"
      ? await ctx.db
          .query("operatorPushSubscriptions")
          .withIndex("by_operator_unit", (q) =>
            q.eq("operatorRef", alert.courierId).eq("unit", alert.unit),
          )
          .collect()
      : await ctx.db
          .query("operatorPushSubscriptions")
          .withIndex("by_unit", (q) => q.eq("unit", alert.unit))
          .collect();
  for (const sub of subscriptions) {
    const actor = await pushSession(ctx, sub);
    if (!actor || (kind === "manager" && !isManagerRole(actor.role))) continue;
    const existing = await ctx.db
      .query("deliveryPushDeliveries")
      .withIndex("by_alert_subscription_kind", (q) =>
        q
          .eq("alertId", alert._id)
          .eq("subscriptionId", sub._id)
          .eq("kind", kind),
      )
      .unique();
    if (existing) continue;
    const deliveryId = await ctx.db.insert("deliveryPushDeliveries", {
      alertId: alert._id,
      subscriptionId: sub._id,
      kind,
      state: "pending",
      attempts: 0,
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, pushSendRef, { deliveryId });
  }
}
export async function enqueueDeliveryPush(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
): Promise<void> {
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (!dispatch) return;
  const current = await deliveryContext(ctx, dispatch._id);
  if (!current || current.proof.confirmed) return;
  const old = await ctx.db
    .query("deliveryPushAlerts")
    .withIndex("by_dispatch_fingerprint", (q) =>
      q
        .eq("dispatchId", dispatch._id)
        .eq("fingerprint", current.proof.fingerprint),
    )
    .unique();
  if (old) return;
  await closeDeliveryPushAlerts(ctx, dispatch._id);
  const now = Date.now();
  const id = await ctx.db.insert("deliveryPushAlerts", {
    unit,
    dispatchId: dispatch._id,
    courierId: dispatch.assignedTo,
    fingerprint: current.proof.fingerprint,
    active: true,
    createdAt: now,
    dueAt: now + receiptDelayMs,
  });
  await ctx.scheduler.runAt(now + receiptDelayMs, escalateRef, { alertId: id });
  // Keep external communication on standby until HTTPS and opt-in are configured.
  if (pushConfiguration().enabled)
    await queuePush(ctx, (await ctx.db.get(id))!, "courier");
}
export async function pendingDeliveryAlerts(ctx: Ctx, unit: string) {
  const rows = await ctx.db
    .query("deliveryPushAlerts")
    .withIndex("by_unit_active_due", (q) =>
      q.eq("unit", unit).eq("active", true).lte("dueAt", Date.now()),
    )
    .collect();
  const pending = [];
  for (const alert of rows) {
    if (!alert.escalatedAt) continue;
    const current = await currentAlert(ctx, alert);
    if (current) pending.push({ alert, ...current });
  }
  return pending;
}
export async function closeDeliveryPushAlerts(
  ctx: MutationCtx,
  dispatchId: Id<"orderDispatches">,
) {
  const rows = await ctx.db
    .query("deliveryPushAlerts")
    .withIndex("by_dispatch_fingerprint", (q) => q.eq("dispatchId", dispatchId))
    .collect();
  for (const row of rows)
    if (row.active) await ctx.db.patch(row._id, { active: false });
}
export async function disableSessionPush(
  ctx: MutationCtx,
  sessionId: Id<"operatorSessions">,
) {
  const rows = await ctx.db
    .query("operatorPushSubscriptions")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .collect();
  for (const row of rows)
    if (!row.disabledAt)
      await ctx.db.patch(row._id, { disabledAt: Date.now() });
}
export function pushActorAllowed(
  actor: Doc<"operators"> & {
    functionsByUnit?: { unit: string; functions: string[] }[];
  },
  unit: string,
) {
  return hasOperationalRole(actor, ["gerente", "delivery"], unit);
}
