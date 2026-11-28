"use node";
import webpush from "web-push";
import { v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import { internalAction } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { ApiFromModules, FunctionReturnType } from "convex/server";
type PushApi = ApiFromModules<{
  push: typeof import("./deliveryPush");
}>["push"];
const claimRef = makeFunctionReference<
  "mutation",
  { deliveryId: Id<"deliveryPushDeliveries"> },
  FunctionReturnType<PushApi["claim"]>
>("notifications/deliveryPush:claim");
const finishRef = makeFunctionReference<
  "mutation",
  {
    deliveryId: Id<"deliveryPushDeliveries">;
    attempt: number;
    statusCode: number;
  },
  FunctionReturnType<PushApi["finish"]>
>("notifications/deliveryPush:finish");
export const send = internalAction({
  args: { deliveryId: v.id("deliveryPushDeliveries") },
  handler: async (ctx, args): Promise<void> => {
    const work = await ctx.runMutation(claimRef, args);
    if (!work) return;
    let statusCode = 0;
    try {
      const response = await webpush.sendNotification(
        work.subscription,
        JSON.stringify(work.payload),
        {
          vapidDetails: {
            subject: process.env.DELIVERY_PUSH_VAPID_SUBJECT!,
            publicKey: process.env.DELIVERY_PUSH_VAPID_PUBLIC_KEY!,
            privateKey: process.env.DELIVERY_PUSH_VAPID_PRIVATE_KEY!,
          },
          timeout: 10000,
          TTL: Math.max(
            0,
            Math.floor((work.payload.expiresAt - Date.now()) / 1000),
          ),
          urgency: "high",
        },
      );
      statusCode = response.statusCode;
    } catch (error) {
      // Never log subscription URLs, encryption keys, headers or response bodies.
      if (
        error &&
        typeof error === "object" &&
        "statusCode" in error &&
        typeof error.statusCode === "number"
      )
        statusCode = error.statusCode;
    }
    await ctx.runMutation(finishRef, {
      ...args,
      attempt: work.attempt,
      statusCode,
    });
  },
});
