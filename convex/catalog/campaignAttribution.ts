import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { BagQuote } from "./bagContracts";
import {
  campaignComboItemPrefix,
  campaignComboProductKey,
} from "./campaignContracts";

export async function campaignAttribution(
  ctx: MutationCtx,
  unit: string,
  bag: BagQuote,
) {
  const quote = await ctx.db.get(bag.quoteId);
  if (!quote) return [];
  const matches = [];
  for (const input of quote.inputs) {
    if (!input.campaignClickId) continue;
    const click = await ctx.db.get(input.campaignClickId);
    if (!click || click.unit !== unit || click.requestId) continue;
    if (
      input.productKey === campaignComboProductKey &&
      click.comboVersion !== undefined
    ) {
      for (const item of bag.items) {
        if (item.itemKey.startsWith(campaignComboItemPrefix(input.itemKey)))
          matches.push({
            clickId: click._id,
            item: {
              itemKey: item.itemKey,
              productId: item.productId,
              campaignId: click.campaignId,
            },
          });
      }
      continue;
    }
    const item = bag.items.find(
      (item) =>
        item.itemKey === input.itemKey && item.productId === click.productId,
    );
    if (item)
      matches.push({
        clickId: click._id,
        item: {
          itemKey: item.itemKey,
          productId: item.productId,
          campaignId: click.campaignId,
        },
      });
  }
  return matches;
}

export async function claimCampaignClicks(
  ctx: MutationCtx,
  requestId: Id<"catalogOrderRequests">,
  matches: Awaited<ReturnType<typeof campaignAttribution>>,
) {
  for (const clickId of new Set(matches.map((match) => match.clickId))) {
    await ctx.db.patch(clickId, { requestId });
  }
}
