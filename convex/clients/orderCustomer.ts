import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { basketOrder, type BasketOrder } from "../operations/basketContracts";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { clientComplete } from "./registry";

const scope = { credential: v.string(), unit: v.string(), order: basketOrder };
export async function customerForOrder(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  if (order.kind === "presencial") {
    const row = await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== unit) throw new ConvexError("client_unavailable");
    return {
      id: row.clientRegistrationId ?? null,
      name: row.clienteNomeSnapshot ?? "Consumidor final",
      phone: row.clienteTelefoneSnapshot ?? "",
    };
  }
  const row = await ctx.db.get(order.requestId);
  if (!row || row.unit !== unit) throw new ConvexError("client_unavailable");
  return {
    id: row.registrationId ?? null,
    name: row.contact.name,
    phone: row.contact.phone,
  };
}
async function access(
  ctx: QueryCtx | MutationCtx,
  credential: string,
  unit: string,
) {
  const session = await resolveOperatorSession(ctx, credential);
  if (
    !session ||
    !unit ||
    unit === "*" ||
    (!session.units.includes(unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
export const context = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const canManage = hasOperationalRole(
      actor,
      ["gerente", "atendente", "caixa"],
      args.unit,
    );
    if (!canManage) return null;
    const source = await customerForOrder(ctx, args.unit, args.order);
    const client = source.id ? await ctx.db.get(source.id) : null;
    if (client && client.kind !== "general" && client.unit !== args.unit)
      throw new ConvexError("client_forbidden");
    const registered = Boolean(client && client.kind !== "general");
    return {
      source,
      clientId: registered && client ? client._id : null,
      name: registered && client ? client.name : source.name,
      complete: Boolean(registered && client && clientComplete(client)),
      canManage,
      canReceive: hasOperationalRole(
        actor,
        ["gerente", "caixa", "atendente"],
        args.unit,
      ),
      manager: hasOperationalRole(actor, ["gerente"], args.unit),
    };
  },
});
/** Explicitly link a record selected/created by the operator; never infer it by name. */
export const link = mutation({
  args: {
    ...scope,
    clientId: v.id("clientRegistrations"),
    expectedId: v.union(v.id("clientRegistrations"), v.null()),
    expectedName: v.string(),
    expectedPhone: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    if (
      !hasOperationalRole(actor, ["gerente", "atendente", "caixa"], args.unit)
    )
      throw new ConvexError("client_forbidden");
    const source = await customerForOrder(ctx, args.unit, args.order);
    const client = await ctx.db.get(args.clientId);
    if (!client || client.unit !== args.unit || client.kind === "general")
      throw new ConvexError("client_unavailable");
    if (source.id === client._id) return;
    if (
      source.id !== args.expectedId ||
      source.name !== args.expectedName ||
      source.phone !== args.expectedPhone
    )
      throw new ConvexError("client_operation_conflict");
    // Changing an established identity is a separate customer-transfer operation.
    if (source.id) {
      const prior = await ctx.db.get(source.id);
      if (prior?.kind !== "general")
        throw new ConvexError("client_operation_conflict");
    }
    if (args.order.kind === "presencial")
      await ctx.db.patch(args.order.pedidoId, {
        clientRegistrationId: client._id,
        clienteNomeSnapshot: client.name,
        clienteTelefoneSnapshot: client.phone,
      });
    else {
      const row = (await ctx.db.get(args.order.requestId))!;
      await ctx.db.patch(args.order.requestId, {
        registrationId: client._id,
        contact: { ...row.contact, name: client.name, phone: client.phone },
      });
    }
    await ctx.db.insert("clientFinanceEvents", {
      unit: args.unit,
      clientId: client._id,
      order: args.order,
      kind: "customer_linked",
      actorId: actor._id,
      actorName: actor.name,
      at: Date.now(),
      detail: JSON.stringify({
        previousId: source.id,
        previousName: source.name,
        previousPhone: source.phone,
        clientId: client._id,
      }),
    });
  },
});
