import { v } from "convex/values";
import { query } from "../_generated/server";
import { checkoutSettings, openAt } from "../business/catalogCheckout";
import { estimateForCart } from "./deliveryEstimates";

export const read = query({
  args: { productKeys: v.array(v.string()), minute: v.number() },
  handler: async (ctx, { productKeys }) => {
    const policy = await checkoutSettings(ctx, "matriz");
    const now = Date.now();
    if (!policy?.showCartEstimate || !openAt(policy.hours, now)) return null;
    return estimateForCart(ctx, "matriz", productKeys, now);
  },
});
