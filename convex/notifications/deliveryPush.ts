import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import {
  currentAlert,
  deliveryContext,
  digestPushEndpoint,
  expirePushMs,
  pushActorAllowed,
  pushConfiguration,
  pushSendRef,
  pushSession,
  queuePush,
  validPushEndpoint,
} from "./deliveryPushModel";
const scope = {
  credential: v.string(),
  unit: v.string(),
  deviceId: v.string(),
};
async function access(
  ctx: QueryCtx | MutationCtx,
  args: { credential: string; unit: string },
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    !(resolved.units.includes(args.unit) || resolved.units.includes("*")) ||
    !pushActorAllowed(resolved.operator, args.unit)
  )
    throw new ConvexError("client_forbidden");
  return resolved;
}
export const status = query({
  args: scope,
  handler: async (ctx, args) => {
    const resolved = await access(ctx, args),
      config = pushConfiguration();
    const rows = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .collect();
    const row = rows.find(
      (r) =>
        r.sessionId === resolved.session._id &&
        r.operatorRef === resolved.operator._id &&
        r.unit === args.unit &&
        !r.disabledAt,
    );
    return {
      enabled: config.enabled,
      configured: config.configured,
      origin: config.origin,
      publicKey: config.configured ? config.publicKey : "",
      subscribed: Boolean(row),
      vibration: row?.vibration ?? true,
    };
  },
});
export const bindDevice = mutation({
  args: { credential: v.string(), deviceId: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveOperatorSession(ctx, args.credential);
    if (!resolved) throw new ConvexError("client_unauthenticated");
    if (!/^[a-f0-9]{64}$/.test(args.deviceId))
      throw new ConvexError("push_invalid_subscription");
    const rows = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .collect();
    for (const row of rows) {
      if (
        row.disabledAt !== undefined ||
        row.sessionId === resolved.session._id
      )
        continue;
      const prior = await ctx.db.get(row.sessionId);
      // A delayed tab from an older login cannot disable a newer association.
      if (!prior || prior._creationTime <= resolved.session._creationTime)
        await ctx.db.patch(row._id, { disabledAt: Date.now() });
    }
    return null;
  },
});
export const subscribe = mutation({
  args: {
    ...scope,
    origin: v.string(),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    vibration: v.boolean(),
  },
  handler: async (ctx, args) => {
    const resolved = await access(ctx, args),
      config = pushConfiguration();
    if (!config.enabled || args.origin !== config.origin)
      throw new ConvexError("push_standby");
    if (
      !/^[a-f0-9]{64}$/.test(args.deviceId) ||
      !validPushEndpoint(args.endpoint) ||
      !/^[A-Za-z0-9_-]{87}$/.test(args.p256dh) ||
      !/^[A-Za-z0-9_-]{22}$/.test(args.auth)
    )
      throw new ConvexError("push_invalid_subscription");
    const own = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_operator_unit", (q) =>
        q.eq("operatorRef", resolved.operator._id).eq("unit", args.unit),
      )
      .collect();
    if (
      own.filter((r) => !r.disabledAt && r.deviceId !== args.deviceId).length >=
      5
    )
      throw new ConvexError("push_device_limit");
    const deviceRows = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .collect();
    const endpointHash = await digestPushEndpoint(args.endpoint);
    const existing = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_endpoint", (q) => q.eq("endpointHash", endpointHash))
      .unique();
    for (const row of [...deviceRows, ...(existing ? [existing] : [])]) {
      if (row.sessionId === resolved.session._id) continue;
      const prior = await ctx.db.get(row.sessionId);
      if (prior && prior._creationTime > resolved.session._creationTime)
        throw new ConvexError("push_session_changed");
    }
    for (const row of deviceRows)
      if (row._id !== existing?._id && !row.disabledAt)
        await ctx.db.patch(row._id, { disabledAt: Date.now() });
    const saved = {
      operatorRef: resolved.operator._id,
      sessionId: resolved.session._id,
      unit: args.unit,
      deviceId: args.deviceId,
      origin: args.origin,
      endpoint: args.endpoint,
      endpointHash,
      p256dh: args.p256dh,
      auth: args.auth,
      vibration: args.vibration,
      updatedAt: Date.now(),
      disabledAt: undefined,
    };
    if (existing) await ctx.db.patch(existing._id, saved);
    else
      await ctx.db.insert("operatorPushSubscriptions", {
        ...saved,
        createdAt: Date.now(),
      });
    return { subscribed: true };
  },
});
export const unsubscribe = mutation({
  args: scope,
  handler: async (ctx, args) => {
    const resolved = await access(ctx, args);
    const rows = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .collect();
    for (const row of rows)
      if (
        row.operatorRef === resolved.operator._id &&
        row.sessionId === resolved.session._id &&
        row.unit === args.unit &&
        !row.disabledAt
      )
        await ctx.db.patch(row._id, { disabledAt: Date.now() });
    return { subscribed: false };
  },
});
export const preference = mutation({
  args: { ...scope, vibration: v.boolean() },
  handler: async (ctx, args) => {
    const resolved = await access(ctx, args);
    const rows = await ctx.db
      .query("operatorPushSubscriptions")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .collect();
    for (const row of rows)
      if (
        row.operatorRef === resolved.operator._id &&
        row.sessionId === resolved.session._id &&
        row.unit === args.unit &&
        !row.disabledAt
      )
        await ctx.db.patch(row._id, {
          vibration: args.vibration,
          updatedAt: Date.now(),
        });
    return { vibration: args.vibration };
  },
});
export const target = query({
  args: { credential: v.string(), alertId: v.id("deliveryPushAlerts") },
  handler: async (ctx, args) => {
    const alert = await ctx.db.get(args.alertId);
    if (!alert) return null;
    const resolved = await access(ctx, {
      credential: args.credential,
      unit: alert.unit,
    }).catch(() => null);
    if (!resolved) return null;
    const { operator } = resolved;
    if (!isManagerRole(operator.role) && operator._id !== alert.courierId)
      return null;
    const current = await deliveryContext(ctx, alert.dispatchId);
    if (
      !current ||
      current.proof.fingerprint !== alert.fingerprint ||
      current.dispatch.assignedTo !== alert.courierId
    )
      return null;
    return { unit: alert.unit, order: current.dispatch.order };
  },
});
export const escalate = internalMutation({
  args: { alertId: v.id("deliveryPushAlerts") },
  handler: async (ctx, { alertId }) => {
    const alert = await ctx.db.get(alertId);
    if (
      !alert ||
      !alert.active ||
      alert.escalatedAt ||
      Date.now() < alert.dueAt
    )
      return;
    if (!(await currentAlert(ctx, alert))) {
      await ctx.db.patch(alertId, { active: false });
      return;
    }
    await ctx.db.patch(alertId, { escalatedAt: Date.now() });
    if (pushConfiguration().enabled)
      await queuePush(ctx, (await ctx.db.get(alertId))!, "manager");
  },
});
export const claim = internalMutation({
  args: { deliveryId: v.id("deliveryPushDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.db.get(deliveryId);
    if (
      !delivery ||
      ["sent", "failed", "skipped"].includes(delivery.state) ||
      (delivery.state === "sending" &&
        Date.now() - (delivery.updatedAt ?? 0) < 60000)
    )
      return null;
    const [alert, sub] = await Promise.all([
      ctx.db.get(delivery.alertId),
      ctx.db.get(delivery.subscriptionId),
    ]);
    const actor = sub ? await pushSession(ctx, sub) : null;
    const current = alert ? await currentAlert(ctx, alert) : null;
    if (
      !pushConfiguration().enabled ||
      !alert ||
      !sub ||
      !actor ||
      !current ||
      Date.now() > alert.createdAt + expirePushMs ||
      delivery.attempts >= 3 ||
      sub.unit !== alert.unit ||
      (delivery.kind === "courier"
        ? actor._id !== alert.courierId
        : !isManagerRole(actor.role) || !alert.escalatedAt) ||
      !validPushEndpoint(sub.endpoint)
    ) {
      await ctx.db.patch(deliveryId, {
        state: "skipped",
        updatedAt: Date.now(),
      });
      return null;
    }
    const attempt = delivery.attempts + 1;
    await ctx.db.patch(deliveryId, {
      state: "sending",
      attempts: attempt,
      updatedAt: Date.now(),
    });
    // A durable lease recovers a crashed action without resetting physical state.
    await ctx.scheduler.runAfter(60000, pushSendRef, { deliveryId });
    return {
      attempt,
      subscription: {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      payload: {
        type: "alvorada-delivery",
        title: "Alvorada · Delivery",
        body:
          delivery.kind === "courier"
            ? `Pedido ${current.number} liberado para entrega.`
            : `Pedido ${current.number} aguarda recebimento há 5 minutos.`,
        path: `/entregas/aviso/${alert._id}`,
        tag: `delivery:${alert._id}:${delivery.kind}`,
        vibration: sub.vibration,
        expiresAt: alert.createdAt + expirePushMs,
      },
    };
  },
});
export const finish = internalMutation({
  args: {
    deliveryId: v.id("deliveryPushDeliveries"),
    attempt: v.number(),
    statusCode: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.deliveryId);
    if (!row || row.state !== "sending" || row.attempts !== args.attempt)
      return;
    const status = args.statusCode;
    if (status === 404 || status === 410)
      await ctx.db.patch(row.subscriptionId, { disabledAt: Date.now() });
    const retry =
      (status === 0 || status === 429 || status >= 500) && row.attempts < 3;
    await ctx.db.patch(row._id, {
      state:
        status >= 200 && status < 300 ? "sent" : retry ? "pending" : "failed",
      statusCode: status,
      updatedAt: Date.now(),
    });
    if (retry)
      await ctx.scheduler.runAfter(
        row.attempts === 1 ? 30000 : 120000,
        pushSendRef,
        { deliveryId: row._id },
      );
  },
});
