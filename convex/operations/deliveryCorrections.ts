import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { isManagerRole } from "../auth/rolePermissions";
import { requireManagerSession } from "../auth/sessionUtils";
import { currentReceipt } from "../catalog/requests";
import { basketOrder, type BasketOrder } from "./basketContracts";
import {
  actorFact,
  decideCorrectionCommission,
  postCommission,
} from "./commissions";
import { authorizeDispatch, ownsDispatch } from "./dispatchAccess";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";

type Ctx = QueryCtx | MutationCtx;
const point = v.object({ latitude: v.number(), longitude: v.number() });
const scope = {
  credential: v.string(),
  unit: v.string(),
  order: basketOrder,
  mode: v.union(v.literal("delivery"), v.literal("atendimento")),
};

async function destination(ctx: Ctx, unit: string, order: BasketOrder) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit || row.cancelled) return null;
    const delivery = currentReceipt(row).delivery;
    return delivery.fulfillment === "delivery" ? delivery.destination : null;
  }
  const row = await ctx.db.get(order.pedidoId);
  if (
    !row ||
    row.unit !== unit ||
    row.statusEntidade !== "ativo" ||
    row.adjustmentCancelled ||
    row.status === "cancelado" ||
    row.modalidadeAtendimento !== "delivery"
  )
    return null;
  return row.enderecoEntrega ?? null;
}

function addressIdentity(
  address: NonNullable<Awaited<ReturnType<typeof destination>>>,
) {
  return JSON.stringify([
    address.logradouro,
    address.numero,
    address.bairro,
    address.complemento ?? "",
    address.referencia ?? "",
    "cidade" in address ? address.cidade : "",
    "uf" in address ? address.uf : "",
  ]);
}

async function locationFor(ctx: Ctx, unit: string, order: BasketOrder) {
  return ctx.db
    .query("orderDeliveryLocations")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
}

export async function approvedDeliveryLocation(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const row = await locationFor(ctx, unit, order);
  if (row?.suggestion?.state !== "approved") return null;
  const address = await destination(ctx, unit, order);
  if (!address || row.addressKey !== addressIdentity(address)) return null;
  return {
    reference: row.suggestion.reference,
    point: row.suggestion.point ?? null,
  };
}

export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorizeDispatch(ctx, args);
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    ownsDispatch(actor, dispatch, args.mode);
    const [address, row] = await Promise.all([
      destination(ctx, args.unit, args.order),
      locationFor(ctx, args.unit, args.order),
    ]);
    if (!address && !row) return null;
    const matches = Boolean(
      address && row?.addressKey === addressIdentity(address),
    );
    const suggestion = row?.suggestion;
    const showSuggestion =
      matches || (isManagerRole(actor.role) && suggestion?.state === "pending");
    return {
      version: row?.version ?? 0,
      originalReference: address?.referencia ?? "",
      flag: matches ? (row?.flag ?? null) : null,
      suggestion: showSuggestion ? (suggestion ?? null) : null,
      hasHistory: Boolean(row),
      approved:
        matches && suggestion?.state === "approved"
          ? { reference: suggestion.reference, point: suggestion.point ?? null }
          : null,
      canFlag:
        Boolean(address) &&
        args.mode === "atendimento" &&
        !dispatch?.departed &&
        dispatch?.state !== "delivered",
      canSubmit:
        Boolean(address) &&
        args.mode === "delivery" &&
        dispatch?.assignedTo === actor._id &&
        dispatch.state !== "delivered" &&
        !(matches && ["pending", "approved"].includes(suggestion?.state ?? "")),
      canWithdraw:
        args.mode === "delivery" &&
        dispatch?.assignedTo === actor._id &&
        suggestion?.state === "pending" &&
        suggestion.submitted.actor.operatorId === actor._id,
      canDecide: isManagerRole(actor.role) && suggestion?.state === "pending",
      canApprove: matches,
    };
  },
});

export const history = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorizeDispatch(ctx, args);
    ownsDispatch(
      actor,
      await dispatchForOrder(ctx, args.unit, args.order),
      args.mode,
    );
    const row = await locationFor(ctx, args.unit, args.order);
    return row
      ? ctx.db
          .query("orderDeliveryLocationEvents")
          .withIndex("by_location", (q) => q.eq("locationId", row._id))
          .order("desc")
          .collect()
      : [];
  },
});

export const pending = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const rows = await ctx.db
      .query("orderDeliveryLocations")
      .withIndex("by_unit_state", (q) =>
        q.eq("unit", args.unit).eq("suggestion.state", "pending"),
      )
      .order("desc")
      .take(50);
    return Promise.all(
      rows.map(async ({ _id, order, suggestion }) => {
        const source =
          order.kind === "catalog"
            ? await ctx.db.get(order.requestId)
            : await ctx.db.get(order.pedidoId);
        const protocol =
          source && "numero" in source
            ? source.numero
            : source && "protocolNumber" in source
              ? String(source.protocolNumber ?? 0).padStart(6, "0")
              : null;
        return {
          id: _id,
          order,
          protocol,
          submittedBy: suggestion?.submitted.actor.name ?? "",
        };
      }),
    );
  },
});

export const change = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    action: v.union(
      v.literal("flag"),
      v.literal("unflag"),
      v.literal("submit"),
      v.literal("withdraw"),
      v.literal("approve"),
      v.literal("reject"),
    ),
    note: v.optional(v.string()),
    point: v.optional(point),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeDispatch(ctx, args);
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    ownsDispatch(actor, dispatch, args.mode);
    const row = await locationFor(ctx, args.unit, args.order);
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("location_conflict");
    const address = await destination(ctx, args.unit, args.order);
    const key = address ? addressIdentity(address) : "";
    const matches = row?.addressKey === key;
    const fact = actorFact(actor);
    const note = args.note?.trim() ?? "";
    if (note.length > 400) throw new ConvexError("location_invalid");
    const version = (row?.version ?? 0) + 1;
    let flag = matches ? row?.flag : undefined;
    let suggestion = row?.suggestion;
    let addressKey = row?.addressKey ?? key;
    if (args.action === "flag" || args.action === "unflag") {
      if (
        !address ||
        args.mode !== "atendimento" ||
        dispatch?.departed ||
        dispatch?.state === "delivered"
      )
        throw new ConvexError("location_unavailable");
      flag = args.action === "flag" ? { note, fact } : undefined;
      if (!matches) {
        if (suggestion?.state === "pending")
          await decideCorrectionCommission(
            ctx,
            args.unit,
            suggestion.origin,
            false,
            fact,
          );
        suggestion = undefined;
      }
      addressKey = key;
    } else if (args.action === "submit") {
      if (
        !address ||
        args.mode !== "delivery" ||
        dispatch?.assignedTo !== actor._id ||
        dispatch.state === "delivered" ||
        (matches && ["pending", "approved"].includes(suggestion?.state ?? ""))
      )
        throw new ConvexError("location_unavailable");
      const pin = args.point;
      if (
        (!pin && (!note || note === address.referencia?.trim())) ||
        (pin &&
          (!Number.isFinite(pin.latitude) ||
            !Number.isFinite(pin.longitude) ||
            Math.abs(pin.latitude) > 90 ||
            Math.abs(pin.longitude) > 180))
      )
        throw new ConvexError("location_invalid");
      if (suggestion?.state === "pending")
        await decideCorrectionCommission(
          ctx,
          args.unit,
          suggestion.origin,
          false,
          fact,
        );
      const origin = `correction:${dispatchKey(args.order)}:${version}`;
      suggestion = {
        origin,
        state: "pending",
        submitted: fact,
        reference: note,
        ...(pin ? { point: pin } : {}),
      };
      addressKey = key;
      await postCommission(ctx, {
        unit: args.unit,
        order: args.order,
        kind: "correction",
        origin,
        collaboratorId: actor._id,
        fact,
      });
    } else {
      if (!suggestion || suggestion.state !== "pending")
        throw new ConvexError("location_unavailable");
      if (args.action === "withdraw") {
        if (
          args.mode !== "delivery" ||
          dispatch?.assignedTo !== actor._id ||
          suggestion.submitted.actor.operatorId !== actor._id
        )
          throw new ConvexError("client_forbidden");
      } else if (
        !isManagerRole(actor.role) ||
        (args.action === "approve" && (!address || !matches))
      ) {
        throw new ConvexError("location_unavailable");
      }
      const status =
        args.action === "approve"
          ? "approved"
          : args.action === "reject"
            ? "rejected"
            : "withdrawn";
      suggestion = { ...suggestion, state: status, decided: fact };
      if (status === "approved") flag = undefined;
      await decideCorrectionCommission(
        ctx,
        args.unit,
        suggestion.origin,
        status === "approved",
        fact,
      );
    }
    const patch = { version, addressKey, flag, suggestion };
    const locationId =
      row?._id ??
      (await ctx.db.insert("orderDeliveryLocations", {
        unit: args.unit,
        order: args.order,
        orderKey: dispatchKey(args.order),
        ...patch,
      }));
    if (row) await ctx.db.patch(row._id, patch);
    await ctx.db.insert("orderDeliveryLocationEvents", {
      locationId,
      version,
      action: args.action,
      fact,
      note:
        args.action === "submit" && args.point
          ? [note, `${args.point.latitude}, ${args.point.longitude}`]
              .filter(Boolean)
              .join(" · ")
          : note,
    });
    return version;
  },
});
