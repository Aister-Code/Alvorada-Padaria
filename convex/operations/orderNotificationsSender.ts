"use node";
import { v } from "convex/values";
import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { officialTemplatePayload } from "./orderNotificationsModel";
import { whatsappOutbound, whatsappTemplate } from "./whatsappConfig";

export const watch = internalAction({
  args: { id: v.id("orderStatusRecipientConsents"), version: v.number() },
  handler: async (ctx, args): Promise<void> => {
    if (process.env.ALVORADA_WHATSAPP_ENABLED !== "true") return;
    const next = await ctx.runMutation(
      internal.operations.orderNotifications.nextForConsent,
      args,
    );
    if (!next) return;
    if (next.id)
      await ctx.runAction(internal.operations.orderNotificationsSender.send, {
        id: next.id,
      });
    for (const id of next.ids ?? []) {
      await ctx.runAction(internal.operations.orderNotificationsSender.send, { id });
    }
    if (!next.finished)
      await ctx.scheduler.runAfter(
        60_000,
        internal.operations.orderNotificationsSender.watch,
        args,
      );
  },
});

// Activation additionally requires recorded consent and approved Meta templates.
// An uncertain request is held for reconciliation instead of being resent.
export const send = internalAction({
  args: { id: v.id("orderStatusNotifications") },
  handler: async (ctx, args): Promise<{ status: string }> => {
    if (process.env.ALVORADA_WHATSAPP_ENABLED !== "true")
      return { status: "disabled" };
    const configuration = whatsappOutbound();
    if (!configuration) return { status: "awaiting_configuration" };
    const { token, phoneId, version } = configuration;
    const candidate = await ctx.runQuery(
      internal.operations.orderNotifications.message,
      args,
    );
    const template = candidate ? whatsappTemplate(candidate.stage) : undefined;
    if (!candidate || !template || !candidate.optedInAt)
      return { status: "awaiting_configuration" };
    const message = await ctx.runMutation(
      internal.operations.orderNotifications.claim,
      args,
    );
    if (!message) return { status: "unavailable" };
    try {
      const response = await fetch(
        `https://graph.facebook.com/${version}/${phoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            officialTemplatePayload({
              to: message.phone,
              template,
              customer: message.customer,
              protocol: message.protocol,
              forecast: message.forecast || "Confira a previsão com a equipe.",
            }),
          ),
          signal: AbortSignal.timeout(15_000),
        },
      );
      const payload: unknown = await response.json();
      const messages =
        payload && typeof payload === "object" && "messages" in payload
          ? payload.messages
          : null;
      const first = Array.isArray(messages) ? messages[0] : null;
      const messageId =
        first && typeof first.id === "string" ? first.id : undefined;
      if (!response.ok || !messageId) throw new Error("meta_send_unconfirmed");
      await ctx.runMutation(internal.operations.orderNotifications.finish, {
        ...args,
        messageId,
        uncertain: false,
      });
      return { status: "accepted" };
    } catch {
      await ctx.runMutation(internal.operations.orderNotifications.finish, {
        ...args,
        uncertain: true,
      });
      return { status: "uncertain" };
    }
  },
});
