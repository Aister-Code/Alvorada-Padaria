import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { channelPermission } from "../production/functions";
import { findCustomerContext } from "../catalog/customerContexts";
import { isCustomerCredential } from "../catalog/customerContextContracts";
import { currentReceipt } from "../catalog/requests";
import { canReadOperationalOrder } from "../operations/orderCardHelpers";
import type {
  SharedChatScope,
  ChatTarget,
  StoredChatTarget,
} from "./nativeContracts";

export type ChatCtx = QueryCtx | MutationCtx;
export type ChatActor =
  | {
      kind: "customer";
      key: string;
      unit: string;
      name: string;
      context: Doc<"catalogCustomerContexts">;
    }
  | {
      kind: "operator";
      key: string;
      unit: string;
      name: string;
      operator: Doc<"operators">;
    };
export type ChatIdentity = {
  unit: string;
  contextId: Id<"catalogCustomerContexts">;
  target: StoredChatTarget;
  targetKey: string;
  name: string;
};
export function chatFail(code = "chat_forbidden"): never {
  throw new ConvexError(code);
}
export async function chatActor(
  ctx: ChatCtx,
  scope: SharedChatScope,
): Promise<ChatActor | null> {
  if (scope.audience === "customer") {
    if (!isCustomerCredential(scope.credential)) return null;
    const context = await findCustomerContext(ctx, scope.credential);
    if (
      !context ||
      context.revokedAt !== undefined ||
      context.unit !== "matriz"
    )
      return null;
    return {
      kind: "customer",
      key: `customer:${context._id}`,
      unit: context.unit,
      name: context.contact.name,
      context,
    };
  }
  if (!/^[a-f0-9]{64}$/.test(scope.credential)) return null;
  const session = await resolveOperatorSession(ctx, scope.credential);
  if (!session) return null;
  if (
    !scope.unit ||
    scope.unit === "*" ||
    (!session.units.includes(scope.unit) && !session.units.includes("*"))
  )
    return null;
  if (!channelPermission(session.operator, scope.unit, "whatsappAttendance"))
    return null;
  return {
    kind: "operator",
    key: `operator:${session.operator._id}`,
    unit: scope.unit,
    name: session.operator.name,
    operator: session.operator,
  };
}
export function nativeHelpAccess(actor: ChatActor) {
  return (
    actor.kind === "customer" ||
    hasOperationalRole(actor.operator, ["gerente", "atendente"], actor.unit)
  );
}
export async function chatIdentity(
  ctx: ChatCtx,
  scope: SharedChatScope,
  target: ChatTarget,
): Promise<{ actor: ChatActor; identity: ChatIdentity } | null> {
  const actor = await chatActor(ctx, scope);
  if (!actor) return null;
  if (target.kind === "thread") {
    const thread = await ctx.db.get(target.threadId);
    if (!thread || thread.unit !== actor.unit) return null;
    if (actor.kind === "customer") {
      if (thread.contextId !== actor.context._id) return null;
    } else if (thread.target.kind === "help") {
      if (!nativeHelpAccess(actor)) return null;
    } else if (
      !(await canReadOperationalOrder(ctx, {
        credential: scope.credential,
        unit: actor.unit,
        order: thread.target.order,
      }))
    )
      return null;
    return {
      actor,
      identity: {
        unit: thread.unit,
        contextId: thread.contextId,
        target: thread.target,
        targetKey: thread.targetKey,
        name: thread.name,
      },
    };
  }
  if (target.kind === "help") {
    if (actor.kind !== "customer") return null;
    return {
      actor,
      identity: {
        unit: actor.unit,
        contextId: actor.context._id,
        target,
        targetKey: "help",
        name: actor.context.contact.name,
      },
    };
  }
  // Encomendas reuse the registry's explicit private context link. A phone alone
  // never grants ownership, and ordinary legacy POS orders remain ineligible.
  if (target.order.kind === "presencial") {
    const order = await ctx.db.get(target.order.pedidoId);
    const client = order?.clientRegistrationId
      ? await ctx.db.get(order.clientRegistrationId)
      : null;
    const context = client?.catalogContextId
      ? await ctx.db.get(client.catalogContextId)
      : null;
    if (
      !order?.encomenda ||
      order.unit !== actor.unit ||
      !client ||
      (client.unit !== actor.unit && client.unit !== "*") ||
      !context ||
      context.revokedAt !== undefined ||
      context.unit !== actor.unit ||
      context.registrationId !== client._id
    )
      return null;
    if (
      actor.kind === "customer"
        ? actor.context._id !== context._id
        : !(await canReadOperationalOrder(ctx, {
            credential: scope.credential,
            unit: actor.unit,
            order: target.order,
          }))
    )
      return null;
    return {
      actor,
      identity: {
        unit: order.unit,
        contextId: context._id,
        target,
        targetKey: `presencial:${order._id}`,
        name: order.clienteNomeSnapshot ?? client.name,
      },
    };
  }
  // A phone or a legacy POS order is not proof of ownership of a public customer session.
  if (target.order.kind !== "catalog" || actor.unit !== "matriz") return null;
  const request = await ctx.db.get(target.order.requestId);
  if (!request || request.unit !== actor.unit) return null;
  if (actor.kind === "customer") {
    if (request.contextId !== actor.context._id) return null;
  } else if (
    !(await canReadOperationalOrder(ctx, {
      credential: scope.credential,
      unit: actor.unit,
      order: target.order,
    }))
  )
    return null;
  return {
    actor,
    identity: {
      unit: request.unit,
      contextId: request.contextId,
      target,
      targetKey: `catalog:${request._id}`,
      name: currentReceipt(request).contact.name,
    },
  };
}
export async function existingChatThread(ctx: ChatCtx, identity: ChatIdentity) {
  return ctx.db
    .query("erpChatThreads")
    .withIndex("by_unit_context_target", (q) =>
      q
        .eq("unit", identity.unit)
        .eq("contextId", identity.contextId)
        .eq("targetKey", identity.targetKey),
    )
    .unique();
}
export async function requireChatThread(
  ctx: ChatCtx,
  scope: SharedChatScope,
  threadId: Id<"erpChatThreads">,
) {
  const access = await chatIdentity(ctx, scope, { kind: "thread", threadId });
  const thread = access ? await ctx.db.get(threadId) : null;
  if (!access || !thread) chatFail();
  return { ...access, thread };
}
export function requireChatWriter(
  actor: ChatActor,
  thread: Doc<"erpChatThreads">,
) {
  // Responsibility records who assumed/replied. It does not create an extra
  // transfer lock for another collaborator already authorized for this order.
  if (actor.unit !== thread.unit) chatFail();
}
export async function ensureChatThread(
  ctx: MutationCtx,
  scope: SharedChatScope,
  target: ChatTarget,
) {
  const access = await chatIdentity(ctx, scope, target);
  if (!access) chatFail();
  let thread = await existingChatThread(ctx, access.identity);
  if (!thread) {
    const at = Date.now();
    const id = await ctx.db.insert("erpChatThreads", {
      ...access.identity,
      channel: "erp",
      status: access.actor.kind === "customer" ? "pending" : "active",
      version: 0,
      lastSeq: 0,
      lastCustomerSeq: 0,
      lastOperatorSeq: 0,
      customerMessageCount: 0,
      operatorMessageCount: 0,
      customerUnread: false,
      createdAt: at,
      updatedAt: at,
    });
    thread = (await ctx.db.get(id))!;
  }
  requireChatWriter(access.actor, thread);
  return { ...access, thread };
}
