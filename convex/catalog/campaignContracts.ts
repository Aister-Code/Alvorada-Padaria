import { v, type Infer } from "convex/values";
import { bagInputValidator } from "./bagContracts";

export const campaignComboComponent = v.object({
  productId: v.id("products"),
  input: bagInputValidator,
});
export const campaignCombo = v.object({
  items: v.array(campaignComboComponent),
  fixedCents: v.optional(v.number()),
});
export type CampaignCombo = Infer<typeof campaignCombo>;
export const campaignComboProductKey = "!campaign-combo";
export const campaignComboBagKey = (clickId: string) =>
  `campaign-combo:${clickId}`;
export const campaignComboItemPrefix = (bagKey: string) => `${bagKey}:`;

export const campaignSlot = v.object({
  position: v.number(),
  assetId: v.id("catalogCampaignAssets"),
  seconds: v.number(),
  enabled: v.boolean(),
});
export const campaignDraft = {
  title: v.string(),
  productId: v.optional(v.id("products")),
  combo: v.optional(campaignCombo),
  accountId: v.optional(v.id("financialAccounts")),
  from: v.optional(v.string()),
  to: v.optional(v.string()),
  enabled: v.boolean(),
  slots: v.array(campaignSlot),
  whatsapp: v.optional(v.id("catalogCampaignAssets")),
  instagram: v.optional(v.id("catalogCampaignAssets")),
};
export const campaignItem = v.object({
  itemKey: v.string(),
  productId: v.id("products"),
  campaignId: v.id("catalogCampaigns"),
});
export const campaignMime = v.union(
  v.literal("image/jpeg"),
  v.literal("image/png"),
  v.literal("image/webp"),
  v.literal("video/mp4"),
  v.literal("video/webm"),
);
export const campaignMediaLimit = 4 * 1024 * 1024;
export type CampaignSlot = Infer<typeof campaignSlot>;
export type CampaignMime = Infer<typeof campaignMime>;

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Manaus",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const campaignDay = (time = Date.now()) => dayFormat.format(time);
export function campaignDateStart(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const time = Date.parse(day + "T00:00:00-04:00");
  return Number.isFinite(time) && campaignDay(time) === day ? time : NaN;
}
export function campaignRunsOn(
  campaign: { from?: string; to?: string },
  day: string,
) {
  return (
    (!campaign.from || campaign.from <= day) &&
    (!campaign.to || day <= campaign.to)
  );
}
